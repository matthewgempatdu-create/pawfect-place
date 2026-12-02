import { PawIcon } from "../components/iconsComponent";

export default function ComingSoon({ title }) {
  return (
    <section className="page-section">
      <h1 className="page-title">{title}</h1>

      <div className="empty-state">
        <PawIcon className="empty-state__icon" />
        <h2 className="empty-state__title">Coming soon</h2>
        <p className="empty-state__text">This page is still being built. Please check back soon.</p>
      </div>
    </section>
  );
}