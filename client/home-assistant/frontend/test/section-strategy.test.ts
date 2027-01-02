import { expect, test } from "bun:test";
import { configSections, findPage } from "../src/pages";
import type { SystemBridgeEntities } from "../src/registry";
import { PAGE_RELEASES, SECTION_RELEASES } from "../src/release";
import {
  joinSections,
  SECTIONS,
  type SectionContext,
  type SectionName,
} from "../src/sections";
import { STRATEGY_TYPE } from "../src/types";
import { pageSections } from "../src/view-strategy";

const entities = (single: [string, string][]): SystemBridgeEntities => ({
  device: {
    id: "device",
    name: "example-host",
    name_by_user: null,
    identifiers: [["system_bridge", "uuid"]],
    configuration_url: null,
  },
  webClientUrl: undefined,
  single: new Map(single),
  items: {
    audio_input: new Map(),
    audio_output: new Map(),
    battery: new Map(),
    core: new Map(),
    disk: new Map(),
    display: new Map(),
    gpu: new Map(),
    interface: new Map(),
    mount: new Map(),
    service: new Map(),
  },
});

const build = (
  sectionEntities: SystemBridgeEntities,
  sections: SectionName[],
) => {
  const context: SectionContext = {
    entities: sectionEntities,
    item: undefined,
    hours: 1,
    percentage: undefined,
    mediaFeatures: [],
    audioFeatures: [],
    inputSource: true,
    link: undefined,
  };

  return joinSections(sections.map((section) => SECTIONS[section](context)));
};

const headings = (sectionEntities: SystemBridgeEntities) =>
  build(sectionEntities, ["power-commands", "saved-commands"])
    ?.cards.filter((card) => card.type === "heading")
    .map((card) => ("heading" in card ? card.heading : undefined));

test("reads a Commands section saved before modules as both command sections", () => {
  expect(
    configSections({ type: STRATEGY_TYPE, section: "commands" }).sections,
  ).toEqual(["power-commands", "saved-commands"]);
});

test("puts a module's sections in its page order", () => {
  expect(
    configSections({
      type: STRATEGY_TYPE,
      module: "system",
      sections: ["saved-commands", "power-commands"],
    }).sections,
  ).toEqual(["power-commands", "saved-commands"]);
});

test("names sections that don't exist", () => {
  expect(
    configSections({ type: STRATEGY_TYPE, sections: ["system", "nope"] }),
  ).toEqual({ sections: ["system"], unknown: ["nope"] });
});

test("joins command sections, leaving out one with nothing to show", () => {
  const power: [string, string] = ["power_lock", "button.host_lock"];

  expect(headings(entities([power]))).toEqual(["Commands"]);
  expect(
    headings(entities([power, ["command_backup", "button.host_back_up"]])),
  ).toEqual(["Commands", "Saved commands"]);
  expect(build(entities([]), ["power-commands", "saved-commands"])).toBe(
    undefined,
  );
});

const services = (
  names: string[],
  single: [string, string][] = [["services_busy", "binary_sensor.host_busy"]],
) => {
  const base = entities(single);

  for (const name of names) {
    base.items.service.set(`units:${name}`, {
      name,
      fields: new Map([["health", `sensor.host_${name}`]]),
      labels: new Map([["health", name]]),
    });
  }

  return base;
};

const outline = (sectionEntities: SystemBridgeEntities) =>
  build(sectionEntities, ["services"])?.cards.map((card) =>
    "heading" in card
      ? card.heading
      : "entity" in card
        ? card.entity
        : card.type,
  );

test("shows Busy, then what needs attention, then every service by name", () => {
  expect(outline(services(["mirror", "backup"]))).toEqual([
    "Services",
    "binary_sensor.host_busy",
    "entity-filter",
    "Health",
    "sensor.host_backup",
    "sensor.host_mirror",
  ]);
});

test("leaves out the Health heading without both Busy and a service", () => {
  expect(outline(services([]))).toEqual([
    "Services",
    "binary_sensor.host_busy",
  ]);
  expect(outline(services(["backup"], []))).toEqual([
    "Services",
    "entity-filter",
    "sensor.host_backup",
  ]);
});

test("lists only services that need attention, and nothing while none do", () => {
  const filter = build(services(["mirror", "backup"]), [
    "services",
  ])?.cards.find(({ type }) => type === "entity-filter");

  expect(filter).toMatchObject({
    entities: [
      { entity: "sensor.host_backup" },
      { entity: "sensor.host_mirror" },
    ],
    conditions: [
      {
        condition: "state",
        state: ["failed", "missing", "stale", "degraded", "warning"],
      },
    ],
    show_empty: false,
  });
});

test("widens the services section as there are more of them", () => {
  const span = (count: number) =>
    build(services(Array.from({ length: count }, (_, index) => `s${index}`)), [
      "services",
    ])?.column_span;

  expect([0, 2, 20, 21, 60].map(span)).toEqual([undefined, 1, 1, 2, 3]);
});

test("has no Services page for a computer with no services", () => {
  const page = findPage("services");

  const sections = (sectionEntities: SystemBridgeEntities) =>
    page && pageSections(page, sectionEntities, {});

  expect(sections(services([], []))).toEqual([]);
  expect(sections(services(["backup"]))).toHaveLength(1);
});

test("gates the Services page and section at 2027.1", () => {
  expect(PAGE_RELEASES.get("services")).toBe("2027.1");
  expect(SECTION_RELEASES.get("services")).toBe("2027.1");
});

test("shows the power event in Power and not among the command buttons", () => {
  const power = entities([
    ["power", "event.host_power"],
    ["power_sleep", "button.host_sleep"],
    ["power_profile", "select.host_power_profile"],
  ]);

  const shown = (section: SectionName) =>
    build(power, [section])?.cards.flatMap((card) =>
      "entity" in card ? [card.entity] : [],
    );

  expect(shown("power")).toEqual([
    "select.host_power_profile",
    "event.host_power",
  ]);
  expect(shown("power-commands")).toEqual(["button.host_sleep"]);
});
