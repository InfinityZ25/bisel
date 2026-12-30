/*
 * Every family and every example there is, each from its own file in families/
 * and examples/. Nobody adds a line here: the build looks in the folders, so
 * two people drawing two families never touch the same file.
 */
import foundExamples from "examples:all";
import foundFamilies from "families:all";

export const families = foundFamilies;
export const examples = foundExamples;
