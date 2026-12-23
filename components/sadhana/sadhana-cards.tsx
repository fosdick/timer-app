/**
 * Your saved Sadhana cards, shared by the sphere and the bookmark on each
 * tab. The list logic is pure and tested in assets/data/sadhana-store.ts; this
 * file only stores it and asks the questions.
 *
 * Saving, renaming and deleting use the system's own dialogs (Alert.prompt,
 * iOS), so they read correctly with VoiceOver and need no custom UI.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";

import { cardFlow, stackDrop, stackFlows, type SadhanaCard } from "@/assets/data/sadhana";
import {
  addCard,
  addToStack,
  MAX_CARDS,
  newStack,
  parseSadhanaList,
  removeCard,
  renameCard,
  SADHANA_CARDS_KEY,
  takeFromStack,
  type SadhanaList,
} from "@/assets/data/sadhana-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

/** A card to save: everything but its id, which the store assigns. */
export type NewSadhanaCard = SadhanaCard extends infer C ? (C extends SadhanaCard ? Omit<C, "id"> : never) : never;

interface SadhanaCards {
  cards: SadhanaCard[];
  loaded: boolean;
  add: (card: NewSadhanaCard) => SadhanaCard | null;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  addFlow: (stackId: string, flowId: string) => void;
  takeFlow: (stackId: string, flowId: string) => void;
}

const Ctx = createContext<SadhanaCards>({
  cards: [],
  loaded: false,
  add: () => null,
  rename: () => {},
  remove: () => {},
  addFlow: () => {},
  takeFlow: () => {},
});

export function SadhanaCardsProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<SadhanaList>({ v: 1, cards: [] });
  const [loaded, setLoaded] = useState(false);
  // The latest list, so add() can return the saved card synchronously.
  const latest = useRef(list);
  latest.current = list;

  useEffect(() => {
    AsyncStorage.getItem(SADHANA_CARDS_KEY)
      .then((raw) => (raw ? JSON.parse(raw) : null))
      .catch(() => null)
      .then((raw) => {
        setList(parseSadhanaList(raw));
        setLoaded(true);
      });
  }, []);

  const commit = useCallback((next: SadhanaList) => {
    latest.current = next;
    setList(next);
    AsyncStorage.setItem(SADHANA_CARDS_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const add = useCallback(
    (card: NewSadhanaCard) => {
      const r = addCard(latest.current, card, Date.now());
      if (!r) return null;
      commit(r.list);
      return r.card;
    },
    [commit],
  );
  const rename = useCallback((id: string, name: string) => commit(renameCard(latest.current, id, name)), [commit]);
  const remove = useCallback((id: string) => commit(removeCard(latest.current, id)), [commit]);

  const addFlow = useCallback((id: string, flow: string) => commit(addToStack(latest.current, id, flow)), [commit]);
  const takeFlow = useCallback((id: string, flow: string) => commit(takeFromStack(latest.current, id, flow)), [commit]);

  const value = useMemo(
    () => ({ cards: list.cards, loaded, add, rename, remove, addFlow, takeFlow }),
    [list, loaded, add, rename, remove, addFlow, takeFlow],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSadhanaCards = () => useContext(Ctx);

/**
 * Save to Sadhana: ask for a name (pre-filled), then add the card. The
 * bookmark on each tab calls this with the tab's current setup.
 */
export function useSaveToSadhana() {
  const { cards, add } = useSadhanaCards();
  return useCallback(
    (card: NewSadhanaCard, words?: { title: string; message: string }) => {
      if (cards.length >= MAX_CARDS) {
        Alert.alert("Sadhana is full", `It holds up to ${MAX_CARDS} practices. Delete one to make room.`);
        return;
      }
      Alert.prompt(
        words?.title ?? "Save to Sadhana",
        words?.message ?? (card.tab === "yoga" && card.yoga.flowId ? "Adds this flow as a new circle." : "Adds this setup as a new circle."),
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Save",
            isPreferred: true,
            onPress: (name?: string) => {
              const saved = add({ ...card, name: name ?? card.name } as NewSadhanaCard);
              if (!saved) Alert.alert("Name needed", "Give the practice a name to save it.");
            },
          },
        ],
        "plain-text",
        card.name,
      );
    },
    [cards.length, add],
  );
}

/**
 * Stacks: circles that hold yoga flows. Dropping one flow's circle on another
 * asks for a name and makes one; dropping a flow on a stack adds it.
 */
export function useStacking() {
  const { cards, addFlow } = useSadhanaCards();
  const save = useSaveToSadhana();
  return useMemo(() => {
    const drop = (carried: SadhanaCard, onto: SadhanaCard) => {
      const flow = cardFlow(carried);
      if (stackDrop(carried, onto) === "join" && flow) return addFlow(onto.id, flow.id);
      const stack = newStack(carried, onto);
      if (stack) save(stack, { title: "New stack", message: `A circle holding ${onto.name} and ${carried.name}.` });
    };
    /** VoiceOver's way to stack: choose the circle from a list. */
    const choose = (card: SadhanaCard) => {
      const onto = cards.filter((c) => stackDrop(card, c) !== null);
      if (onto.length === 0) {
        Alert.alert("Nothing to stack with", "Save another flow with the bookmark on the Yoga tab first.");
        return;
      }
      Alert.alert(`Stack ${card.name} with`, undefined, [
        ...onto.map((c) => ({ text: c.name, onPress: () => drop(card, c) })),
        { text: "Cancel", style: "cancel" as const },
      ]);
    };
    return { drop, choose };
  }, [cards, addFlow, save]);
}

/** The edit dialog: rename or delete a card (delete asks again), or take a flow out of a stack. */
export function useEditSadhanaCard() {
  const { rename, remove, takeFlow } = useSadhanaCards();
  const takeOut = useCallback(
    (card: SadhanaCard) =>
      Alert.alert(`Take out of ${card.name}`, undefined, [
        ...(stackFlows(card) ?? []).map((f) => ({ text: f.name, onPress: () => takeFlow(card.id, f.id) })),
        { text: "Cancel", style: "cancel" as const },
      ]),
    [takeFlow],
  );
  const confirmDelete = useCallback(
    (card: SadhanaCard) =>
      Alert.alert(
        `Delete ${card.name}?`,
        "Its circle is removed. Past sessions stay in your practice history.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Delete", style: "destructive", onPress: () => remove(card.id) },
        ],
      ),
    [remove],
  );
  const promptRename = useCallback(
    (card: SadhanaCard) =>
      Alert.prompt(
        "Rename",
        undefined,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Save", isPreferred: true, onPress: (name?: string) => name !== undefined && rename(card.id, name) },
        ],
        "plain-text",
        card.name,
      ),
    [rename],
  );
  return useMemo(
    () => ({
      edit: (card: SadhanaCard) =>
        Alert.alert(card.name, undefined, [
          { text: "Rename", onPress: () => promptRename(card) },
          ...((stackFlows(card)?.length ?? 0) > 1 ? [{ text: "Take a flow out", onPress: () => takeOut(card) }] : []),
          { text: "Delete", style: "destructive", onPress: () => confirmDelete(card) },
          { text: "Cancel", style: "cancel" },
        ]),
      rename: promptRename,
      remove: confirmDelete,
      takeOut,
    }),
    [promptRename, confirmDelete, takeOut],
  );
}
