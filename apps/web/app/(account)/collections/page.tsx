import { redirect } from 'next/navigation';

export default function CollectionsRedirectPage() {
  redirect('/profile?tab=collections');
}
