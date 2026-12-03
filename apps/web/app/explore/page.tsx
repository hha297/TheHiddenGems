import { redirect } from 'next/navigation';

/** Legacy explore URL — map lives at `/`. */
export default function ExplorePage() {
  redirect('/');
}
