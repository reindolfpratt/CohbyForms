import { type TJsEnvironmentStateSurvey } from "@formbricks/types/js";
import { type TResponseData, type TResponseTtc, type TResponseVariables } from "@formbricks/types/responses";
import { type TSurveyBlock } from "@formbricks/types/surveys/blocks";
import { evaluateLogic, performActions } from "@/lib/logic";

export interface TNavigationResult {
  /** Block or ending to show next, undefined when there is nothing left to show */
  nextBlockId: string | undefined;
  variables: TResponseVariables;
  /** Elements the evaluated logic turned into required ones */
  requiredElementIds: string[];
}

export interface TResumePosition {
  blockId: string | undefined;
  /** Blocks that were shown before the resume position, oldest first */
  history: string[];
  /** Variables as they were before each block in the history was submitted */
  variableStack: { questionId: string; variables: TResponseVariables }[];
  variables: TResponseVariables;
  /** Elements made required, grouped by the first element of the block whose logic did it */
  requiredBy: Record<string, string[]>;
}

/** A block whose elements are all hidden has nothing to show and gets skipped */
export const isBlockVisible = (block: TSurveyBlock): boolean =>
  block.elements.some((element) => !element.hidden);

export const getInitialVariables = (survey: TJsEnvironmentStateSurvey): TResponseVariables =>
  survey.variables.reduce<TResponseVariables>((acc, variable) => {
    acc[variable.id] = variable.value;
    return acc;
  }, {});

const evaluateBlockLogic = (
  survey: TJsEnvironmentStateSurvey,
  block: TSurveyBlock,
  data: TResponseData,
  variables: TResponseVariables,
  languageCode: string
): TNavigationResult => {
  let jumpTarget: string | undefined;
  let updatedVariables = { ...variables };
  const requiredElementIds: string[] = [];

  for (const logic of block.logic ?? []) {
    if (!evaluateLogic(survey, data, updatedVariables, logic.conditions, languageCode)) continue;

    const result = performActions(survey, logic.actions, data, updatedVariables);
    jumpTarget = jumpTarget ?? result.jumpTarget;
    requiredElementIds.push(...result.requiredQuestionIds);
    updatedVariables = { ...updatedVariables, ...result.calculations };
  }

  const blockIndex = survey.blocks.findIndex((b) => b.id === block.id);

  return {
    nextBlockId: jumpTarget || block.logicFallback || survey.blocks[blockIndex + 1]?.id,
    variables: updatedVariables,
    requiredElementIds,
  };
};

/**
 * Follows the survey from a candidate block until something can be shown. The logic of skipped blocks still
 * applies, as if the respondent had submitted them empty.
 */
const skipHiddenBlocks = (
  survey: TJsEnvironmentStateSurvey,
  start: TNavigationResult,
  data: TResponseData,
  languageCode: string
): TNavigationResult => {
  const skippedBlockIds = new Set<string>();
  const requiredElementIds = [...start.requiredElementIds];
  let { nextBlockId, variables } = start;

  for (;;) {
    const candidate = survey.blocks.find((block) => block.id === nextBlockId);
    if (!candidate || isBlockVisible(candidate)) break;

    if (skippedBlockIds.has(candidate.id)) {
      // Hidden blocks that jump to each other would never end
      nextBlockId = undefined;
      break;
    }

    skippedBlockIds.add(candidate.id);
    const result = evaluateBlockLogic(survey, candidate, data, variables, languageCode);
    nextBlockId = result.nextBlockId;
    variables = result.variables;
    requiredElementIds.push(...result.requiredElementIds);
  }

  return { nextBlockId, variables, requiredElementIds };
};

/** Where the survey continues after the given block was submitted */
export const getNextBlock = (
  survey: TJsEnvironmentStateSurvey,
  block: TSurveyBlock,
  data: TResponseData,
  variables: TResponseVariables,
  languageCode: string
): TNavigationResult =>
  skipHiddenBlocks(
    survey,
    evaluateBlockLogic(survey, block, data, variables, languageCode),
    data,
    languageCode
  );

/** The first block with something to show. Falls back to the very first block if all of them are hidden. */
export const getFirstBlock = (
  survey: TJsEnvironmentStateSurvey,
  data: TResponseData,
  variables: TResponseVariables,
  languageCode: string
): TNavigationResult => {
  const firstBlockId = survey.blocks[0]?.id;
  const result = skipHiddenBlocks(
    survey,
    { nextBlockId: firstBlockId, variables, requiredElementIds: [] },
    data,
    languageCode
  );

  const isBlock = survey.blocks.some((block) => block.id === result.nextBlockId);
  return isBlock ? result : { nextBlockId: firstBlockId, variables, requiredElementIds: [] };
};

/**
 * Replays the survey with saved answers, starting at the first block, until a block matches. Collects everything
 * the back button and the logic need on the way.
 */
const replayUntil = (
  survey: TJsEnvironmentStateSurvey,
  data: TResponseData,
  languageCode: string,
  isTarget: (block: TSurveyBlock) => boolean
): { position: TResumePosition; isTargetReached: boolean } => {
  const first = getFirstBlock(survey, data, getInitialVariables(survey), languageCode);
  const position: TResumePosition = {
    blockId: first.nextBlockId,
    history: [],
    variableStack: [],
    variables: first.variables,
    requiredBy: {},
  };

  for (;;) {
    const block = survey.blocks.find((b) => b.id === position.blockId);
    if (!block || position.history.includes(block.id)) return { position, isTargetReached: false };
    if (isTarget(block)) return { position, isTargetReached: true };

    const next = getNextBlock(survey, block, data, position.variables, languageCode);
    // An unfinished response has to continue on a block, never on an ending
    if (!survey.blocks.some((b) => b.id === next.nextBlockId)) return { position, isTargetReached: false };

    const firstElementId = block.elements[0].id;
    position.history.push(block.id);
    position.variableStack.push({ questionId: firstElementId, variables: position.variables });
    if (next.requiredElementIds.length > 0) {
      position.requiredBy[firstElementId] = next.requiredElementIds;
    }
    position.blockId = next.nextBlockId;
    position.variables = next.variables;
  }
};

/**
 * Finds the page the respondent left off at. That is the page the progress was saved on or, if it is unknown or
 * no longer part of the survey, the first page that was not submitted. A page counts as submitted when time was
 * recorded for one of its elements.
 */
export const getResumePosition = (
  survey: TJsEnvironmentStateSurvey,
  data: TResponseData,
  ttc: TResponseTtc,
  languageCode: string,
  savedBlockId?: string
): TResumePosition => {
  const saved = savedBlockId
    ? replayUntil(survey, data, languageCode, (block) => block.id === savedBlockId)
    : undefined;

  const position = saved?.isTargetReached
    ? saved.position
    : replayUntil(
        survey,
        data,
        languageCode,
        (block) => !block.elements.some((element) => !element.hidden && ttc[element.id] !== undefined)
      ).position;

  if (survey.welcomeCard.enabled) {
    const variables = getInitialVariables(survey);
    if (position.history.length === 0 && !saved?.isTargetReached) {
      return { ...position, blockId: "start", variables };
    }
    position.history.unshift("start");
    position.variableStack.unshift({ questionId: "start", variables });
  }

  return position;
};
