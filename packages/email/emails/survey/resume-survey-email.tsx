import { Container, Heading, Text } from "@react-email/components";
import { EmailButton } from "../../src/components/email-button";
import { EmailFooter } from "../../src/components/email-footer";
import { EmailTemplate } from "../../src/components/email-template";
import { exampleData } from "../../src/lib/example-data";
import { t as mockT } from "../../src/lib/mock-translate";
import { TEmailTemplateLegalProps } from "../../src/types/email";
import { TFunction } from "../../src/types/translations";

interface ResumeSurveyEmailProps extends TEmailTemplateLegalProps {
  readonly surveyName: string;
  readonly resumeLink: string;
  readonly logoUrl?: string;
  readonly t?: TFunction;
}

export function ResumeSurveyEmail({
  surveyName,
  resumeLink,
  logoUrl,
  t = mockT,
  ...legalProps
}: ResumeSurveyEmailProps): React.JSX.Element {
  return (
    <EmailTemplate logoUrl={logoUrl} t={t} {...legalProps}>
      <Container>
        <Heading>{t("emails.resume_survey_email_heading")}</Heading>
        <Text className="text-sm">{t("emails.resume_survey_email_text", { surveyName })}</Text>
        <EmailButton href={resumeLink} label={t("emails.resume_survey_email_button")} />
        <Text className="text-sm">{t("emails.resume_survey_email_link_validity")}</Text>
        <Text className="text-sm text-slate-400">{t("emails.resume_survey_email_ignore")}</Text>
        <EmailFooter t={t} />
      </Container>
    </EmailTemplate>
  );
}

// Default export for preview server
export default function ResumeSurveyEmailPreview(): React.JSX.Element {
  return <ResumeSurveyEmail {...exampleData.resumeSurveyEmail} />;
}
