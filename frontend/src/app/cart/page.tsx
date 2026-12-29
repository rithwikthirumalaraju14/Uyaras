import { BagContents } from "@/components/bag";
export default function CartPage() {
  return (
    <section className="section">
      <p className="eyebrow">YOUR EVERYDAY, IN THE MAKING</p>
      <h1>Your bag.</h1>
      <BagContents />
    </section>
  );
}
