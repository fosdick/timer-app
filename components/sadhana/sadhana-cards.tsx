/**
 * Your saved My Sadhana cards, shared by the sphere and the bookmark on each
 * tab. The list logic is pure and tested in assets/data/sadhana-store.ts; this
 * file only stores it and asks the questions.
 *
 * Saving, renaming and deleting use the system's own dialogs (Alert.prompt,
 * iOS), so they read correctly with VoiceOver and need no custom UI.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";

import { type SadhanaCard } from "@/assets/data/sadhana";
import {
  addCard,
  MAX_CARDS,
  parseSadhanaList,
  removeCard,
  renameCard,
  SADHANA_CARDS_KEY,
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
}

const Ctx = createContext<SadhanaCards>({
  cards: [],
  loaded: false,
  add: () => null,
  rename: () => {},
  remove: () => {},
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

  const value = useMemo(() => ({ cards: list.cards, loaded, add, rename, remove }), [list, loaded, add, rename, remove]);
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
    (card: NewSadhanaCard) => {
      if (cards.length >= MAX_CARDS) {
        Alert.alert("My Sadhana is full", `It holds up to ${MAX_CARDS} practices. Delete one to make room.`);
        return;
      }
      Alert.prompt(
        "Save to My Sadhana",
        "Adds this setup as a new circle.",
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

/** The edit dialog: rename or delete a card (delete asks again). */
export function useEditSadhanaCard() {
  const { rename, remove } = useSadhanaCards();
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
          { text: "Delete", style: "destructive", onPress: () => confirmDelete(card) },
          { text: "Cancel", style: "cancel" },
        ]),
      rename: promptRename,
      remove: confirmDelete,
    }),
    [promptRename, confirmDelete],
  );
}
