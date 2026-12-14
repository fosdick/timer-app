import { useAppStyles } from "@/components/user-preferences-context";
import { ThemedView } from "@/components/ThemedView";
import SadhanaScreen from "@/components/sadhana/SadhanaScreen";
import { BannerAdsView } from "@/components/banner-ads-view";

// My Sadhana — the first tab and where the app opens.
export default function SadhanaTabScreen() {
  const { screen: screenStyles } = useAppStyles();
  return (
    <ThemedView style={screenStyles.viewBody}>
      <SadhanaScreen />
      <BannerAdsView></BannerAdsView>
    </ThemedView>
  );
}
