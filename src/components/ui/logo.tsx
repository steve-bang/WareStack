/** Biểu tượng WareStack: ba tầng hàng xếp chồng, tầng trên là điểm nhấn xanh. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg className="logomark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#12c79a" />
      <path d="M16 6.5 25.5 11.5 16 16.5 6.5 11.5z" fill="#04261d" />
      <path d="M6.5 15.5 16 20.5l9.5-5" fill="none" stroke="#04261d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.5 20 16 25l9.5-5" fill="none" stroke="#04261d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity=".55" />
    </svg>
  );
}
