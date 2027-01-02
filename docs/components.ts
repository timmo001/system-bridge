import DemoFrame from "@timmo001/docs-kit/blume/demo-frame.astro";
import DemoStage from "@timmo001/docs-kit/blume/demo-stage.astro";
import DemoVideo from "@timmo001/docs-kit/blume/demo-video.astro";
import Feature from "@timmo001/docs-kit/blume/feature.astro";
import FeatureGrid from "@timmo001/docs-kit/blume/feature-grid.astro";
import InstallOption from "@timmo001/docs-kit/blume/install-option.astro";
import InstallSwitch from "@timmo001/docs-kit/blume/install-switch.astro";
import LandingOpening from "@timmo001/docs-kit/blume/landing-opening.astro";
import Question from "@timmo001/docs-kit/blume/question.astro";
import { defineComponents } from "blume";
import HeaderSearch from "./components/header-search.astro";
import MovedSections from "./components/moved-sections.astro";
import PageCards from "./components/page-cards.astro";

export default defineComponents({
  layout: {
    Search: HeaderSearch,
  },
  mdx: {
    DemoFrame,
    DemoStage,
    DemoVideo,
    Feature,
    FeatureGrid,
    InstallOption,
    InstallSwitch,
    LandingOpening,
    MovedSections,
    PageCards,
    Question,
  },
});
