import { content } from "./content";
import Sketches from "./Sketches";

/** Large photos side by side. Laptops slide them with the scroll, phones with a finger. */
export default function Crops() {
  const { title, text, photos } = content.crops;
  return (
    <section id="crops" className="crops on-day bg-day text-night">
      <div className="crops-pin" tabIndex={0} role="region" aria-label="Crop photos">
        <Sketches name="crops" />
        <ul className="crops-track">
          <li className="crops-intro">
            <h2 className="display">{title}</h2>
            <p className="mt-5 max-w-sm text-body text-night/75">{text}</p>
          </li>
          {photos.map((photo, i) => (
            <li key={photo.file} className={`crop ${photo.tall ? "crop-tall" : "crop-wide"} ${i % 2 ? "crop-low" : ""}`}>
              <div className="crop-frame">
                <img src={`/home/${photo.file}.webp`} alt="" loading="lazy" className="crop-image" />
              </div>
              <p className="mt-3 flex items-baseline justify-between text-title font-semibold">
                {photo.name}
                <span className="font-pixel text-body text-night/60">{String(i + 1).padStart(2, "0")}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
