import type { Metadata } from "next";
import { DemoForm } from "@/components/marketing/lead-form";
import { Html } from "@/components/marketing/static-page";

export const metadata: Metadata = { title: "Liên hệ và đặt lịch xem thử" };

export default function ContactPage() {
  return (
    <>
      <Html slug="contact" part={0} />
      <section className="l3 alt" id="dat-lich">
        <div className="l-w">
          <Html slug="contact" part={1} />
          <div className="l3-two">
            <Html slug="contact" part={2} />
            <DemoForm />
          </div>
        </div>
      </section>
      <Html slug="contact" part={3} />
    </>
  );
}
