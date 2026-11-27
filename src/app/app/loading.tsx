export default function Loading() {
  return (
    <div className="stack" aria-busy="true" aria-label="Đang tải">
      <div className="skel" style={{ height: 40, width: "min(360px,70%)" }} />
      <div className="skel-row">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skel" style={{ height: 108 }} />)}
      </div>
      <div className="skel" style={{ height: 320 }} />
    </div>
  );
}
