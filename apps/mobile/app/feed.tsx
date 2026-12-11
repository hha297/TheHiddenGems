import { Redirect } from 'expo-router';

/** Legacy stack route — Feed lives in the tab bar now. */
export default function FeedRedirect() {
  return <Redirect href="/(tabs)/feed" />;
}
