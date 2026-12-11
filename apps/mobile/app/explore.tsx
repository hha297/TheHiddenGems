import { Redirect, type Href } from 'expo-router';

/** Explore is the primary tab at `/`. */
export default function ExploreRedirect() {
  return <Redirect href={'/' as Href} />;
}
