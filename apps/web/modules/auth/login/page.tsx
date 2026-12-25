import { Metadata } from "next";
import {
  AZURE_OAUTH_ENABLED,
  EMAIL_AUTH_ENABLED,
  GITHUB_OAUTH_ENABLED,
  GOOGLE_OAUTH_ENABLED,
  OIDC_DISPLAY_NAME,
  OIDC_OAUTH_ENABLED,
  PASSWORD_RESET_DISABLED,
  SAML_OAUTH_ENABLED,
  SAML_PRODUCT,
  SAML_TENANT,
  SIGNUP_ENABLED,
} from "@/lib/constants";
import { getCanCreateOrganizations } from "@/lib/organization/access";
import { FormWrapper } from "@/modules/auth/components/form-wrapper";
import { getIsSamlSsoEnabled, getIsSsoEnabled } from "@/modules/ee/license-check/lib/utils";
import { LoginForm } from "./components/login-form";

export const metadata: Metadata = {
  title: "Login",
  description: "Open-source Experience Management. Free & open source.",
};

export const LoginPage = async () => {
  const [isMultiOrgEnabled, isSsoEnabled, isSamlSsoEnabled] = await Promise.all([
    getCanCreateOrganizations(),
    getIsSsoEnabled(),
    getIsSamlSsoEnabled(),
  ]);

  const samlSsoEnabled = isSamlSsoEnabled && SAML_OAUTH_ENABLED;
  return (
    <FormWrapper>
      <LoginForm
        emailAuthEnabled={EMAIL_AUTH_ENABLED}
        publicSignUpEnabled={SIGNUP_ENABLED}
        passwordResetEnabled={!PASSWORD_RESET_DISABLED}
        googleOAuthEnabled={GOOGLE_OAUTH_ENABLED}
        githubOAuthEnabled={GITHUB_OAUTH_ENABLED}
        azureOAuthEnabled={AZURE_OAUTH_ENABLED}
        oidcOAuthEnabled={OIDC_OAUTH_ENABLED}
        oidcDisplayName={OIDC_DISPLAY_NAME}
        isMultiOrgEnabled={isMultiOrgEnabled}
        isSsoEnabled={isSsoEnabled}
        samlSsoEnabled={samlSsoEnabled}
        samlTenant={SAML_TENANT}
        samlProduct={SAML_PRODUCT}
      />
    </FormWrapper>
  );
};
