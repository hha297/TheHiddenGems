import { redirect } from 'next/navigation';

export default function SavedPlacesRedirectPage() {
  redirect('/profile?tab=saved');
}
