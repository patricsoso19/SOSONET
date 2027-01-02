import PaymentCenter from "@/components/payments/PaymentCenter";
export const dynamic = "force-dynamic";
export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ movie?: string }>;
}) {
  const { movie } = await searchParams;
  return <PaymentCenter movieKey={movie ?? null} />;
}
