import type { Metadata } from 'next';
import MyOrdersClient from '@/components/MyOrdersClient';

export const metadata: Metadata = {
  title: 'My Orders | FIGBRICKS',
  description: 'View and track your placed Figbricks minifigure orders.',
};

export default function MyOrdersPage() {
  return <MyOrdersClient />;
}
