/** How the animals of each habitat look. To change one, edit only that habitat's file. */
import type { HabitatAnimal } from "@grow/engine";
import { aegean } from "./aegean.ts";
import type { HabitatAnimalArt } from "./animal.ts";
import { meadow } from "./meadow.ts";
import { monsoon } from "./monsoon.ts";
import { rainforest } from "./rainforest.ts";
import { sierra } from "./sierra.ts";

export const HABITAT_ART: Record<HabitatAnimal, HabitatAnimalArt> = { ...sierra, ...rainforest, ...meadow, ...aegean, ...monsoon };
export const HABITAT_ANIMAL_NAMES = Object.keys(HABITAT_ART) as HabitatAnimal[];
