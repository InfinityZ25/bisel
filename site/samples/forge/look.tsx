/* The clothes of what comes later. They come with it. */
import figures from "./figures.css?inline";
import css from "./pages.css?inline";
import rounds from "./rounds.css?inline";

export const PagesLook = () => <style dangerouslySetInnerHTML={{ __html: css + figures + rounds }} />;
