import { CONTACT_FORM_URL } from "@/lib/site";

/** 問い合わせ先（Google フォーム）。URL が決まるまでは「準備中」と出す */
export function ContactLink() {
  if (!CONTACT_FORM_URL) return <>お問い合わせフォーム（準備中）</>;
  return (
    <a href={CONTACT_FORM_URL} target="_blank" rel="noopener noreferrer">
      お問い合わせフォーム
    </a>
  );
}
