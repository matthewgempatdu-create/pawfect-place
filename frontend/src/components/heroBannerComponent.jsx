import heroImage from "../assets/hero_section.png";

export default function HeroBanner() {
  return (
    <div className="hero-banner">
      <img
        className="hero-banner__img"
        src={heroImage}
        alt="Pawfect Place logo surrounded by photos of cats and dogs"
      />
    </div>
  );
}