import DemoFrame from "@timmo001/docs-kit/blume/demo-frame.astro";
import HeaderSearch from "@timmo001/docs-kit/blume/header-search.astro";
import HomeBanner from "@timmo001/docs-kit/blume/home-banner.astro";
import { defineComponents } from "blume";
import MovedSections from "./components/moved-sections.astro";
import PageCards from "./components/page-cards.astro";

export default defineComponents({
  layout: {
    PageHeader: HomeBanner,
    Search: HeaderSearch,
  },
  mdx: {
    DemoFrame,
    MovedSections,
    PageCards,
  },
});
