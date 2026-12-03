import { Link } from "react-router-dom";
import HeroBanner from "../components/heroBannerComponent";

const adoptionSteps = [
  {
    number: "01",
    title: "Browse the Animals",
    description:
      "Explore the available animals and read their profiles. Check their photos, age, personality, health information, and other details.",
  },
  {
    number: "02",
    title: "Choose Your Companion",
    description:
      "Once you find an animal you are interested in, open its profile and review the information before proceeding.",
  },
  {
    number: "03",
    title: "Submit an Application",
    description:
      "Log in to your adopter account and complete the adoption application. Provide accurate information so the shelter staff can review your request.",
  },
  {
    number: "04",
    title: "Wait for the Review",
    description:
      "The shelter staff will review your application. They may contact you if additional information or clarification is needed.",
  },
  {
    number: "05",
    title: "Coordinate the Next Steps",
    description:
      "If your application moves forward, coordinate with the shelter staff regarding the remaining requirements and arrangements.",
  },
  {
    number: "06",
    title: "Welcome Your New Friend",
    description:
      "Once the adoption is approved and the arrangements are completed, you can welcome your new companion into your home.",
  },
];

const requirements = [
  {
    title: "Responsible Commitment",
    description:
      "Be prepared to provide long-term care, attention, and patience to your adopted animal.",
  },
  {
    title: "Safe Living Environment",
    description:
      "Make sure your home is suitable and safe for the animal you want to adopt.",
  },
  {
    title: "Basic Pet Care",
    description:
      "Be ready to provide proper food, clean water, shelter, exercise, and veterinary care.",
  },
  {
    title: "Accurate Information",
    description:
      "Provide truthful and updated contact details and other information requested in your application.",
  },
  {
    title: "Shelter Policies",
    description:
      "Be willing to follow the shelter's adoption guidelines and any additional requirements.",
  },
];

const faqs = [
  {
    question: "Who can apply to adopt an animal?",
    answer:
      "Anyone who is prepared to provide a safe and caring home may submit an application. The shelter staff will review each application to determine whether the adopter and animal are a suitable match.",
  },
  {
    question: "Is submitting an application a guarantee of adoption?",
    answer:
      "No. Submitting an application only means that you are expressing interest in adopting an animal. The shelter staff must review and approve the application before the adoption can proceed.",
  },
  {
    question: "How long does the application review take?",
    answer:
      "The review period may vary depending on the number of applications and the information provided. Make sure your contact details are correct so the shelter staff can reach you.",
  },
  {
    question: "Are there any adoption fees?",
    answer:
      "Any applicable adoption fees or related costs should be confirmed directly with the shelter staff. Please ask them for the current details before completing the adoption.",
  },
  {
    question: "Can I adopt more than one animal?",
    answer:
      "You may express interest in adopting more than one animal. However, the shelter staff may consider your living situation and ability to care for each animal before approving the applications.",
  },
  {
    question: "Can I visit an animal before adopting?",
    answer:
      "You may ask the shelter staff if a visit or meet-and-greet can be arranged. Availability and arrangements will depend on the shelter's schedule and policies.",
  },
  {
    question: "What if the animal I want is no longer available?",
    answer:
      "Animal availability can change. You can browse the other available animals on Pawfect Place or contact the shelter staff for an update.",
  },
  {
    question: "What should I do after submitting my application?",
    answer:
      "You can check your application status through the My Applications page after logging in. Keep your contact information updated and watch for notifications or messages from the shelter.",
  },
];

export default function AdoptionGuide() {
  return (
    <main className="guide-page">
      <HeroBanner />

      <section className="guide-hero">
        <div className="guide-hero__inner">
          <span className="guide-hero__eyebrow">
            Your journey starts here
          </span>

          <h1 className="guide-hero__title">
            Find Your New Best Friend
          </h1>

          <p className="guide-hero__text">
            Adopting an animal is a meaningful commitment. We are here to
            help you understand the process, prepare your home, and take
            the first steps toward giving an animal a loving family.
          </p>

          <div className="guide-hero__actions">
            <Link to="/animals" className="btn btn--dark">
              Browse Animals
            </Link>

            <a href="#adoption-process" className="btn btn--ghost">
              Learn How It Works
            </a>
          </div>
        </div>
      </section>

      <section className="guide-section" id="adoption-process">
        <div className="guide-section__heading">
          <span className="guide-section__eyebrow">Getting started</span>
          <h2 className="guide-section__title">
            How the Adoption Process Works
          </h2>
          <p className="guide-section__intro">
            Here is a simple overview of what to expect when adopting
            through Pawfect Place.
          </p>
        </div>

        <div className="guide-steps">
          {adoptionSteps.map((step) => (
            <article className="guide-step" key={step.number}>
              <span className="guide-step__number">{step.number}</span>

              <div className="guide-step__content">
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="guide-requirements">
        <div className="guide-section guide-section--compact">
          <div className="guide-section__heading">
            <span className="guide-section__eyebrow">
              Before you apply
            </span>

            <h2 className="guide-section__title">
              Are You Ready to Adopt?
            </h2>

            <p className="guide-section__intro">
              Every animal deserves a safe and caring home. Before
              submitting an application, consider these responsibilities.
            </p>
          </div>

          <div className="guide-requirements__grid">
            {requirements.map((requirement, index) => (
              <article
                className="guide-requirement"
                key={requirement.title}
              >
                <span className="guide-requirement__number">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <h3>{requirement.title}</h3>
                <p>{requirement.description}</p>
              </article>
            ))}
          </div>

          <p className="guide-requirements__note">
            <strong>Please remember:</strong> Additional documents,
            qualifications, or requirements may be requested by the
            shelter staff depending on the animal and the shelter's
            adoption policies.
          </p>
        </div>
      </section>

      <section className="guide-section guide-faq">
        <div className="guide-section__heading">
          <span className="guide-section__eyebrow">
            Need more information?
          </span>

          <h2 className="guide-section__title">
            Frequently Asked Questions
          </h2>

          <p className="guide-section__intro">
            Find answers to common questions about adopting through
            Pawfect Place.
          </p>
        </div>

        <div className="guide-faq__list">
          {faqs.map((faq, index) => (
            <details className="guide-faq__item" key={faq.question}>
              <summary>
                <span className="guide-faq__question">
                  {faq.question}
                </span>

                <span className="guide-faq__icon" aria-hidden="true">
                  +
                </span>
              </summary>

              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="guide-cta">
        <div className="guide-cta__inner">
          <span className="guide-cta__eyebrow">
            A new friendship awaits
          </span>

          <h2>Ready to Meet Your New Companion?</h2>

          <p>
            Take a look at the animals waiting for a loving home. Your
            next best friend might be here.
          </p>

          <Link to="/animals" className="btn btn--dark">
            Explore Available Animals
          </Link>
        </div>
      </section>
    </main>
  );
}