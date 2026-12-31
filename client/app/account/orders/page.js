import { redirect } from 'next/navigation';

// Order history lives on the account page (Orders tab is the default)
export default function AccountOrders() {
  redirect('/account');
}
