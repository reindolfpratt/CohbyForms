import { type JSX } from "preact";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { SurveyContainerProps } from "@formbricks/types/formbricks-surveys";
import { type TJsEnvironmentStateSurvey, TJsFileUploadParams } from "@formbricks/types/js";
import type {
  TResponseData,
  TResponseTtc,
  TResponseUpdate,
  TResponseVariables,
} from "@formbricks/types/responses";
import { TUploadFileConfig } from "@formbricks/types/storage";
import { TSurveyBlock } from "@formbricks/types/surveys/blocks";
import { TSurveyElement } from "@formbricks/types/surveys/elements";
import { BlockConditional } from "@/components/general/block-conditional";
import { EndingCard } from "@/components/general/ending-card";
import { ErrorComponent } from "@/components/general/error-component";
import { FormbricksBranding } from "@/components/general/formbricks-branding";
import { LanguageSwitch } from "@/components/general/language-switch";
import { ProgressBar } from "@/components/general/progress-bar";
import { RecaptchaBranding } from "@/components/general/recaptcha-branding";
import { ResponseErrorComponent } from "@/components/general/response-error-component";
import { SaveProgressModal, type TPrepareSaveResult } from "@/components/general/save-progress-modal";
import { SurveyCloseButton } from "@/components/general/survey-close-button";
import { WelcomeCard } from "@/components/general/welcome-card";
import { AutoCloseWrapper } from "@/components/wrappers/auto-close-wrapper";
import { StackedCardsContainer } from "@/components/wrappers/stacked-cards-container";
import { ApiClient } from "@/lib/api-client";
import {
  getFirstBlock,
  getInitialVariables,
  getNextBlock,
  getResumePosition,
  isBlockVisible,
} from "@/lib/navigation";
import { parseRecallInformation } from "@/lib/recall";
import { ResponseQueue } from "@/lib/response-queue";
import { SurveyState } from "@/lib/survey-state";
import { cn, findBlockByElementId, getDefaultLanguageCode, getElementsFromSurveyBlocks } from "@/lib/utils";
import { TResponseErrorCodesEnum } from "@/types/response-error-codes";

interface VariableStackEntry {
  questionId: string;
  variables: TResponseVariables;
}

export function Survey({
  appUrl,
  environmentId,
  isPreviewMode = false,
  userId,
  contactId,
  mode,
  survey,
  styling,
  isBrandingEnabled,
  onDisplay,
  onResponse,
  onClose,
  onFinished,
  onRetry,
  onDisplayCreated,
  onResponseCreated,
  onOpenExternalURL,
  isRedirectDisabled = false,
  prefillResponseData,
  skipPrefilled,
  languageCode,
  getSetIsError,
  getSetIsResponseSendingFinished,
  getSetBlockId,
  getSetResponseData,
  responseCount,
  startAtQuestionId,
  hiddenFieldsRecord,
  shouldResetQuestionId,
  fullSizeCards = false,
  autoFocus,
  action,
  singleUseId,
  singleUseResponseId,
  savedProgress,
  isSaveProgressEnabled = false,
  isWebEnvironment = true,
  getRecaptchaToken,
  isSpamProtectionEnabled,
  dir = "auto",
  setDir,
  placement,
}: SurveyContainerProps) {
  let apiClient: ApiClient | null = null;

  if (appUrl && environmentId) {
    apiClient = new ApiClient({
      appUrl,
      environmentId,
    });
  }

  const surveyState = useMemo(() => {
    if (appUrl && environmentId) {
      if (mode === "inline") {
        return new SurveyState(survey.id, singleUseId, singleUseResponseId, userId, contactId);
      }

      return new SurveyState(survey.id, null, null, userId, contactId);
    }
    return null;
  }, [appUrl, environmentId, mode, survey.id, userId, singleUseId, singleUseResponseId, contactId]);

  const [hasInteracted, setHasInteracted] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);

  // Where to begin: at a requested question, where the respondent left off earlier, or at the start
  const [initialPosition] = useState(() => {
    const data: TResponseData = { ...savedProgress?.data, ...hiddenFieldsRecord };
    const variables = getInitialVariables(survey);
    const start = { data, history: [], variableStack: [], requiredBy: {} };

    if (startAtQuestionId) {
      const startBlock = findBlockByElementId(survey.blocks, startAtQuestionId);
      if (startBlock && isBlockVisible(startBlock)) return { ...start, blockId: startBlock.id, variables };
    } else if (savedProgress) {
      return {
        data,
        ...getResumePosition(survey, data, savedProgress.ttc, languageCode, savedProgress.blockId),
      };
    } else if (survey.welcomeCard.enabled) {
      return { ...start, blockId: "start", variables };
    }

    const first = getFirstBlock(survey, data, variables, languageCode);
    return { ...start, blockId: first.nextBlockId, variables: first.variables };
  });

  const [localSurvey, setlocalSurvey] = useState<TJsEnvironmentStateSurvey>(survey);
  const [currentVariables, setCurrentVariables] = useState<TResponseVariables>(initialPosition.variables);

  const responseQueue = useMemo(() => {
    if (appUrl && environmentId && surveyState) {
      return new ResponseQueue(
        {
          appUrl,
          environmentId,
          retryAttempts: 4,
          onResponseSendingFailed: (_, errorCode?: TResponseErrorCodesEnum) => {
            setShowError(true);
            setErrorType(errorCode);

            if (getSetIsError) {
              getSetIsError((_prev) => {});
            }
          },
          onResponseSendingFinished: () => {
            setIsResponseSendingFinished(true);

            if (getSetIsResponseSendingFinished) {
              getSetIsResponseSendingFinished((_prev) => {});
            }
          },
          onQuotaFull: (quotaInfo) => {
            if (quotaInfo.action === "endSurvey") {
              setIsResponseSendingFinished(true);
              setIsSurveyFinished(true);
              setBlockId(quotaInfo.endingCardId);
            }
          },
        },
        surveyState
      );
    }

    return null;
  }, [appUrl, environmentId, getSetIsError, getSetIsResponseSendingFinished, surveyState]);

  const questions = useMemo(() => getElementsFromSurveyBlocks(localSurvey.blocks), [localSurvey.blocks]);

  const originalQuestionRequiredStates = useMemo(() => {
    return questions.reduce<Record<string, boolean>>((acc, question) => {
      acc[question.id] = question.required;
      return acc;
    }, {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Only recompute when blocks structure changes
  }, [survey.blocks]);

  // state to keep track of the questions that were made required by each specific question's logic
  const questionRequiredByMap = useRef<Record<string, string[]>>(initialPosition.requiredBy);

  // Update localSurvey when the survey prop changes (it changes in case of survey editor)
  useEffect(() => {
    setlocalSurvey(survey);

    const requiredIds = Object.values(questionRequiredByMap.current).flat();
    if (requiredIds.length > 0) makeQuestionsRequired(requiredIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- makeQuestionsRequired only uses a state setter
  }, [survey]);

  // The initial variables are part of the initial position, so only later changes have to be picked up here
  const appliedVariables = useRef(survey.variables);
  useEffect(() => {
    if (appliedVariables.current === survey.variables) return;
    appliedVariables.current = survey.variables;
    setCurrentVariables(getInitialVariables(survey));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the variables matter
  }, [survey.variables]);

  const autoFocusEnabled = autoFocus ?? window.self === window.top;

  // Block-based navigation: track current block ID instead of question ID
  const [blockId, setBlockId] = useState(initialPosition.blockId);

  // Moves to a block from the outside (survey editor, restart), stepping over blocks without visible elements
  const goToBlock = (targetBlockId: string) => {
    const target = localSurvey.blocks.find((b) => b.id === targetBlockId);
    if (!target || isBlockVisible(target)) {
      setBlockId(targetBlockId);
      return;
    }

    const { nextBlockId } = getNextBlock(
      localSurvey,
      target,
      responseData,
      currentVariables,
      selectedLanguage
    );
    setBlockId(nextBlockId ?? targetBlockId);
  };

  const [errorType, setErrorType] = useState<TResponseErrorCodesEnum | undefined>(undefined);
  const [showError, setShowError] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isResponseSendingFinished, setIsResponseSendingFinished] = useState(
    !getSetIsResponseSendingFinished
  );
  const [isSurveyFinished, setIsSurveyFinished] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState(languageCode);
  const [loadingElement, setLoadingElement] = useState(false);
  const [history, setHistory] = useState<string[]>(initialPosition.history);
  const [responseData, setResponseData] = useState<TResponseData>(initialPosition.data);
  const [_variableStack, setVariableStack] = useState<VariableStackEntry[]>(initialPosition.variableStack);

  const [ttc, setTtc] = useState<TResponseTtc>(savedProgress?.ttc ?? {});
  // Prefilled answers are applied once per block, otherwise going back would undo the respondent's changes
  const prefilledBlockIds = useRef(new Set<string>());
  const cardArrangement = useMemo(() => {
    if (localSurvey.type === "link") {
      return styling.cardArrangement?.linkSurveys ?? "straight";
    }
    return styling.cardArrangement?.appSurveys ?? "straight";
  }, [localSurvey.type, styling.cardArrangement?.linkSurveys, styling.cardArrangement?.appSurveys]);

  // Current block tracking (replaces currentQuestionIndex)
  const currentBlockIndex = localSurvey.blocks.findIndex((b) => b.id === blockId);
  const currentBlock = localSurvey.blocks[currentBlockIndex];

  const contentRef = useRef<HTMLDivElement | null>(null);
  const showProgressBar = !styling.hideProgressBar;
  const getShowSurveyCloseButton = (offset: number) => {
    return offset === 0 && localSurvey.type !== "link";
  };
  const enabledLanguages = localSurvey.languages.filter((lang) => lang.enabled);
  const getShowLanguageSwitch = (offset: number) => {
    return localSurvey.showLanguageSwitch && enabledLanguages.length > 1 && offset <= 0;
  };

  const onFileUpload = async (file: TJsFileUploadParams["file"], params?: TUploadFileConfig) => {
    if (isPreviewMode) {
      // return mock url since an url is required for the preview
      return `https://example.com/${file.name}`;
    }

    if (!apiClient) {
      throw new Error("apiClient not initialized");
    }

    const response = await apiClient.uploadFile(
      {
        type: file.type,
        name: file.name,
        base64: file.base64,
      },
      params
    );

    return response;
  };

  useEffect(() => {
    // scroll to top when block changes
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [blockId]);

  const createDisplay = useCallback(async () => {
    // Skip display creation in preview mode but still trigger the onDisplayCreated callback
    if (isPreviewMode) {
      if (onDisplayCreated) {
        onDisplayCreated();
      }
      if (onDisplay) {
        onDisplay();
      }
      return;
    }

    if (apiClient && surveyState && responseQueue) {
      try {
        const display = await apiClient.createDisplay({
          surveyId: survey.id,
          ...(userId && { userId }),
          ...(contactId && { contactId }),
        });

        if (!display.ok) {
          // @ts-expect-error -- display.error is of type ApiErrorResponse
          throw new Error(display.error);
        }

        surveyState.updateDisplayId(display.data.id);
        responseQueue.updateSurveyState(surveyState);

        if (onDisplayCreated) {
          onDisplayCreated();
        }
      } catch (err) {
        console.error("error creating display: ", err);
      }
    }
  }, [
    apiClient,
    surveyState,
    responseQueue,
    survey.id,
    userId,
    contactId,
    onDisplayCreated,
    isPreviewMode,
    onDisplay,
  ]);

  useEffect(() => {
    // call onDisplay when component is mounted

    if (appUrl && environmentId) {
      createDisplay();
    } else {
      onDisplay?.();
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps -- onDisplay should only be called once
  }, []);

  useEffect(() => {
    if (getSetIsError) {
      getSetIsError((value: boolean) => {
        setShowError(value);
      });
    }
  }, [getSetIsError]);

  // The callers keep calling the function they got first, so it has to reach the latest state through a ref
  const goToBlockRef = useRef(goToBlock);
  goToBlockRef.current = goToBlock;

  useEffect(() => {
    if (getSetBlockId) {
      getSetBlockId((value: string) => {
        goToBlockRef.current(value);
      });
    }
  }, [getSetBlockId]);

  useEffect(() => {
    if (getSetResponseData) {
      getSetResponseData((value: TResponseData) => {
        prefilledBlockIds.current.clear();
        setResponseData(value);
      });
    }
  }, [getSetResponseData]);

  useEffect(() => {
    if (getSetIsResponseSendingFinished) {
      getSetIsResponseSendingFinished((value: boolean) => {
        setIsResponseSendingFinished(value);
      });
    }
  }, [getSetIsResponseSendingFinished]);

  useEffect(() => {
    setSelectedLanguage(languageCode);
  }, [languageCode]);

  const onChange = (responseDataUpdate: TResponseData) => {
    const updatedResponseData = { ...responseData, ...responseDataUpdate };
    setResponseData(updatedResponseData);
  };

  const onChangeVariables = (variables: TResponseVariables) => {
    const updatedVariables = { ...currentVariables, ...variables };
    setCurrentVariables(updatedVariables);
  };

  const makeQuestionsRequired = (requiredQuestionIds: string[]): void => {
    const updateElementIfRequired = (element: TSurveyElement) => {
      if (requiredQuestionIds.includes(element.id)) {
        return { ...element, required: true };
      }
      return element;
    };

    const updateBlockElements = (block: TSurveyBlock) => ({
      ...block,
      elements: block.elements.map(updateElementIfRequired),
    });

    setlocalSurvey((prevSurvey) => ({
      ...prevSurvey,
      blocks: prevSurvey.blocks.map(updateBlockElements),
    }));
  };

  const revertRequiredChangesByQuestion = (questionId: string): void => {
    const questionsToRevert = questionRequiredByMap.current[questionId] || [];

    if (questionsToRevert.length > 0) {
      const revertElementIfNeeded = (element: TSurveyElement) => {
        if (questionsToRevert.includes(element.id)) {
          return {
            ...element,
            required: originalQuestionRequiredStates[element.id] ?? element.required,
          };
        }
        return element;
      };

      const updateBlockElements = (block: TSurveyBlock) => ({
        ...block,
        elements: block.elements.map(revertElementIfNeeded),
      });

      setlocalSurvey((prevSurvey) => ({
        ...prevSurvey,
        blocks: prevSurvey.blocks.map(updateBlockElements),
      }));

      // remove the question from the map
      delete questionRequiredByMap.current[questionId];
    }
  };

  const pushVariableState = (currentQuestionId: string) => {
    setVariableStack((prevStack) => [
      ...prevStack,
      { questionId: currentQuestionId, variables: { ...currentVariables } },
    ]);
  };

  const popVariableState = () => {
    setVariableStack((prevStack) => {
      const newStack = [...prevStack];
      const poppedState = newStack.pop();
      if (poppedState) {
        setCurrentVariables(poppedState.variables);
      }
      return newStack;
    });
  };

  const evaluateLogicAndGetNextBlockId = (
    data: TResponseData
  ): { nextBlockId: string | undefined; calculatedVariables: TResponseVariables } => {
    if (blockId === "start") {
      const first = getFirstBlock(localSurvey, responseData, currentVariables, selectedLanguage);
      return {
        nextBlockId: first.nextBlockId ?? localSurvey.endings[0]?.id,
        calculatedVariables: first.variables,
      };
    }

    if (!currentBlock) {
      console.error(
        "Block not found. blockId:",
        blockId,
        "available blocks:",
        localSurvey.blocks.map((b) => b.id)
      );
      throw new Error("Block not found");
    }

    const { nextBlockId, variables, requiredElementIds } = getNextBlock(
      localSurvey,
      currentBlock,
      { ...responseData, ...data },
      currentVariables,
      selectedLanguage
    );

    if (requiredElementIds.length > 0) {
      if (currentBlock.elements[0]) {
        questionRequiredByMap.current[currentBlock.elements[0].id] = requiredElementIds;
      }
      makeQuestionsRequired(requiredElementIds);
    }

    return { nextBlockId, calculatedVariables: variables };
  };

  const getWebSurveyMeta = useCallback(() => {
    if (!isWebEnvironment) return {};

    const url = new URL(window.location.href);
    const source = url.searchParams.get("source");

    return {
      url: url.href,
      ...(source ? { source } : {}),
    };
  }, [isWebEnvironment]);

  const onResponseCreateOrUpdate = useCallback(
    async (responseUpdate: TResponseUpdate) => {
      // Always trigger the onResponse callback even in preview mode
      if (!appUrl || !environmentId) {
        onResponse?.({
          data: responseUpdate.data,
          ttc: responseUpdate.ttc,
          finished: responseUpdate.finished,
          variables: responseUpdate.variables,
          language: responseUpdate.language,
          endingId: responseUpdate.endingId,
        });
        return;
      }

      // Skip response creation in preview mode but still trigger the onResponseCreated callback
      if (isPreviewMode) {
        onResponseCreated?.();

        // When in preview mode, set isResponseSendingFinished to true if the response is finished
        if (responseUpdate.finished) {
          setIsResponseSendingFinished(true);
        }
        return;
      }

      if (surveyState && responseQueue) {
        if (contactId) {
          surveyState.updateContactId(contactId);
        }

        if (userId) {
          surveyState.updateUserId(userId);
        }

        responseQueue.updateSurveyState(surveyState);
        responseQueue.add({
          data: responseUpdate.data,
          ttc: responseUpdate.ttc,
          finished: responseUpdate.finished,
          language:
            responseUpdate.language === "default" ? getDefaultLanguageCode(survey) : responseUpdate.language,
          meta: {
            ...getWebSurveyMeta(),
            action,
          },
          variables: responseUpdate.variables,
          displayId: surveyState.displayId,
          endingId: responseUpdate.endingId,
          hiddenFields: hiddenFieldsRecord,
        });

        onResponseCreated?.();
      }
    },
    [
      appUrl,
      environmentId,
      isPreviewMode,
      surveyState,
      responseQueue,
      onResponse,
      onResponseCreated,
      contactId,
      userId,
      survey,
      action,
      hiddenFieldsRecord,
      getWebSurveyMeta,
    ]
  );

  useEffect(() => {
    if (isPreviewMode || !survey.recaptcha?.enabled) return;

    if (!isSpamProtectionEnabled) {
      setShowError(true);
      setErrorType(TResponseErrorCodesEnum.InvalidDeviceError);
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps -- this is a one-time effect
  }, []);

  useEffect(() => {
    if (isResponseSendingFinished && isSurveyFinished) {
      // Post a message to the parent window indicating that the survey is completed.
      window.parent.postMessage("formbricksSurveyCompleted", "*"); // NOSONAR typescript:S2819 // We can't check the targetOrigin here because we don't know the parent window's origin.
      onFinished?.();
    }
  }, [isResponseSendingFinished, isSurveyFinished, onFinished]);

  // Creating a response needs a spam protection token, updating one does not
  const ensureRecaptchaToken = async (): Promise<boolean> => {
    if (!isSpamProtectionEnabled || surveyState?.responseId || !getRecaptchaToken) return true;

    const token = await getRecaptchaToken();
    if (responseQueue && token) {
      responseQueue.setResponseRecaptchaToken(token);
      return true;
    }

    setShowError(true);
    setErrorType(TResponseErrorCodesEnum.RecaptchaError);
    return false;
  };

  // Stores what has been entered on the current page, so that the resume link brings all of it back
  const persistCurrentPage = async (): Promise<TPrepareSaveResult> => {
    if (isPreviewMode || !surveyState || !responseQueue) return { ok: false, reason: "preview" };

    const pageData: TResponseData = {};
    currentBlock?.elements.forEach((element) => {
      if (!element.hidden && responseData[element.id] !== undefined) {
        pageData[element.id] = responseData[element.id];
      }
    });

    if (Object.keys(pageData).length > 0) {
      if (!(await ensureRecaptchaToken())) return { ok: false, reason: "failed" };

      onResponseCreateOrUpdate({
        data: pageData,
        ttc: {},
        finished: false,
        variables: currentVariables,
        language: selectedLanguage,
      });
    }

    if (!(await responseQueue.flush())) return { ok: false, reason: "failed" };
    if (!surveyState.responseId) return { ok: false, reason: "empty" };

    return { ok: true, responseId: surveyState.responseId, blockId };
  };

  const onSubmit = async (surveyResponseData: TResponseData, responsettc: TResponseTtc) => {
    // Get the first responded element ID for tracking
    const respondedElementIds = Object.keys(surveyResponseData);
    const firstRespondedElementId = respondedElementIds[0];

    setLoadingElement(true);

    if (!(await ensureRecaptchaToken())) {
      setLoadingElement(false);
      return;
    }

    pushVariableState(firstRespondedElementId);

    const { nextBlockId, calculatedVariables } = evaluateLogicAndGetNextBlockId(surveyResponseData);
    const finished =
      nextBlockId === undefined || !localSurvey.blocks.map((block) => block.id).includes(nextBlockId);

    setIsSurveyFinished(finished);

    const endingId = nextBlockId
      ? localSurvey.endings.find((ending) => ending.id === nextBlockId)?.id
      : undefined;

    onChange(surveyResponseData);
    onChangeVariables(calculatedVariables);

    onResponseCreateOrUpdate({
      data: surveyResponseData,
      ttc: responsettc,
      finished,
      variables: calculatedVariables,
      language: selectedLanguage,
      endingId,
    });

    if (nextBlockId) {
      setBlockId(nextBlockId);
    } else if (finished) {
      // Survey is finished, show the first ending or set to a value > blocks.length
      const firstEndingId = localSurvey.endings[0]?.id;
      if (firstEndingId) {
        setBlockId(firstEndingId);
      } else {
        // No endings defined, set blockId to trigger ending screen
        setBlockId("end");
      }
    }
    // add current block to history
    if (blockId) setHistory([...history, blockId]);
    setLoadingElement(false);
  };

  const onBack = (): void => {
    let prevBlockId;
    // use history if available
    if (history.length > 0) {
      const newHistory = [...history];
      prevBlockId = newHistory.pop();
      setHistory(newHistory);
    } else {
      // otherwise go back to previous block in array
      prevBlockId = localSurvey.blocks.slice(0, currentBlockIndex).reverse().find(isBlockVisible)?.id;
    }
    popVariableState();
    if (!prevBlockId) throw new Error("Block not found");

    // Revert required changes by the first element in the previous block
    const prevBlock = localSurvey.blocks.find((b) => b.id === prevBlockId);
    if (prevBlock?.elements[0]) {
      revertRequiredChangesByQuestion(prevBlock.elements[0].id);
    }

    setBlockId(prevBlockId);
  };

  const retryResponse = async () => {
    if (responseQueue) {
      setIsRetrying(true);
      const result = await responseQueue.processQueue();
      setIsRetrying(false);

      if (result.success) {
        setShowError(false);
        setErrorType(undefined);
      }
    } else {
      onRetry?.();
    }
  };

  const getCardContent = (blockIdx: number, offset: number): JSX.Element | undefined => {
    if (showError) {
      switch (errorType) {
        case TResponseErrorCodesEnum.ResponseSendingError:
          return (
            <ResponseErrorComponent
              responseData={responseQueue?.getUnsentData() ?? responseData}
              questions={questions}
              onRetry={retryResponse}
              isRetrying={isRetrying}
            />
          );
        case TResponseErrorCodesEnum.RecaptchaError:
        case TResponseErrorCodesEnum.InvalidDeviceError:
          return (
            <>
              {localSurvey.type !== "link" ? (
                <div className="bg-survey-bg flex h-6 justify-end pr-2 pt-2">
                  <SurveyCloseButton onClose={onClose} />
                </div>
              ) : null}
              <ErrorComponent errorType={errorType} />
            </>
          );
      }
    }

    const content = () => {
      if (blockIdx === -1) {
        return (
          <WelcomeCard
            key="start"
            headline={localSurvey.welcomeCard.headline}
            subheader={localSurvey.welcomeCard.subheader}
            fileUrl={localSurvey.welcomeCard.fileUrl}
            buttonLabel={localSurvey.welcomeCard.buttonLabel}
            onSubmit={onSubmit}
            survey={localSurvey}
            languageCode={selectedLanguage}
            responseCount={responseCount}
            autoFocusEnabled={autoFocusEnabled}
            isCurrent={offset === 0}
            responseData={responseData}
            variablesData={currentVariables}
            isPreviewMode={isPreviewMode}
            fullSizeCards={fullSizeCards}
          />
        );
      } else if (blockIdx >= localSurvey.blocks.length) {
        const endingCard = localSurvey.endings.find((ending) => {
          return ending.id === blockId;
        });
        if (endingCard) {
          return (
            <EndingCard
              survey={localSurvey}
              endingCard={endingCard}
              isRedirectDisabled={isRedirectDisabled}
              autoFocusEnabled={autoFocusEnabled}
              isCurrent={offset === 0}
              languageCode={selectedLanguage}
              isResponseSendingFinished={isResponseSendingFinished}
              responseData={responseData}
              variablesData={currentVariables}
              onOpenExternalURL={onOpenExternalURL}
              isPreviewMode={isPreviewMode}
              fullSizeCards={fullSizeCards}
            />
          );
        }
      } else {
        const block = localSurvey.blocks[blockIdx];
        const visibleBlocks = localSurvey.blocks.filter(isBlockVisible);
        return (
          Boolean(block) && (
            <BlockConditional
              surveyLanguages={localSurvey.languages}
              key={block.id}
              surveyId={localSurvey.id}
              block={{
                ...block,
                elements: block.elements.map((element) =>
                  parseRecallInformation(element, selectedLanguage, responseData, currentVariables)
                ),
              }}
              value={responseData}
              onChange={onChange}
              onSubmit={onSubmit}
              onBack={onBack}
              ttc={ttc}
              setTtc={setTtc}
              onFileUpload={onFileUpload}
              isFirstBlock={block.id === (visibleBlocks[0] ?? localSurvey.blocks[0])?.id}
              skipPrefilled={skipPrefilled}
              prefilledResponseData={
                offset === 0 && !prefilledBlockIds.current.has(block.id) ? prefillResponseData : undefined
              }
              onPrefilled={() => prefilledBlockIds.current.add(block.id)}
              isLastBlock={block.id === (visibleBlocks.at(-1) ?? localSurvey.blocks.at(-1))?.id}
              languageCode={selectedLanguage}
              autoFocusEnabled={autoFocusEnabled}
              isBackButtonHidden={localSurvey.isBackButtonHidden}
              onOpenExternalURL={onOpenExternalURL}
              dir={dir}
              fullSizeCards={fullSizeCards}
              onSave={isSaveProgressEnabled ? () => setIsSaveModalOpen(true) : undefined}
            />
          )
        );
      }
    };

    const isLanguageSwitchVisible = getShowLanguageSwitch(offset);
    const isCloseButtonVisible = getShowSurveyCloseButton(offset);

    return (
      <AutoCloseWrapper
        survey={localSurvey}
        onClose={onClose}
        questionIdx={blockIdx} // Now tracks block index, not question index
        hasInteracted={hasInteracted}
        setHasInteracted={setHasInteracted}>
        <div
          className={cn(
            "no-scrollbar bg-survey-bg flex h-full w-full flex-col justify-between overflow-hidden transition-all duration-1000 ease-in-out",
            offset === 0 || cardArrangement === "simple" ? "opacity-100" : "opacity-0"
          )}>
          <div className={cn("relative")}>
            <div className="flex w-full flex-col items-end">
              {showProgressBar ? <ProgressBar survey={localSurvey} blockId={blockId} /> : null}

              <div
                className={cn(
                  "relative w-full",
                  isCloseButtonVisible || isLanguageSwitchVisible ? "h-8" : "h-5"
                )}>
                <div className={cn("flex w-full items-center justify-end")}>
                  {isLanguageSwitchVisible && (
                    <LanguageSwitch
                      survey={localSurvey}
                      surveyLanguages={localSurvey.languages}
                      setSelectedLanguageCode={setSelectedLanguage}
                      hoverColor={styling.inputColor?.light ?? "#f8fafc"}
                      borderRadius={styling.roundness ?? 8}
                      setDir={setDir}
                      dir={dir}
                    />
                  )}
                  {isLanguageSwitchVisible && isCloseButtonVisible && (
                    <div aria-hidden="true" className="z-1001 h-5 w-px bg-slate-200" />
                  )}

                  {isCloseButtonVisible && (
                    <SurveyCloseButton
                      onClose={onClose}
                      hoverColor={styling.inputColor?.light ?? "#f8fafc"}
                      borderRadius={styling.roundness ?? 8}
                    />
                  )}
                </div>
              </div>
            </div>
            <div
              ref={contentRef}
              className={cn(
                loadingElement ? "animate-pulse opacity-60" : "",
                fullSizeCards ? "" : "my-auto"
              )}>
              {content()}
            </div>

            <div
              className={cn(
                "flex flex-col justify-center gap-2",
                isCloseButtonVisible || isLanguageSwitchVisible ? "p-2" : "p-3"
              )}>
              {isBrandingEnabled ? <FormbricksBranding /> : null}
              {isSpamProtectionEnabled ? <RecaptchaBranding /> : null}
            </div>
          </div>
        </div>
      </AutoCloseWrapper>
    );
  };

  return (
    <>
      <StackedCardsContainer
        cardArrangement={cardArrangement}
        currentBlockId={blockId}
        getCardContent={getCardContent}
        survey={localSurvey}
        styling={styling}
        onReset={() => {
          const startId = localSurvey.welcomeCard.enabled ? "start" : localSurvey.blocks[0]?.id;
          if (startId) goToBlock(startId);
        }}
        shouldResetBlockId={shouldResetQuestionId}
        fullSizeCards={fullSizeCards}
        placement={placement}
      />
      {isSaveProgressEnabled ? (
        <SaveProgressModal
          open={isSaveModalOpen}
          setOpen={setIsSaveModalOpen}
          surveyId={survey.id}
          prepareSave={persistCurrentPage}
          saveProgressApiUrl={`${appUrl ?? ""}/api/v1/client/save-progress`}
        />
      ) : null}
    </>
  );
}
