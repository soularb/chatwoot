export const chatwootConfig = {
  apiUrl: process.env.CHATWOOT_API_URL,
  accessToken: process.env.CHATWOOT_API_ACCESS_TOKEN,

  // API endpoints
  endpoints: {
    accounts: '/api/v1/accounts',
    platformAccounts: '/platform/api/v1/accounts',
    users: (accountId) => `/platform/api/v1/accounts/${accountId}/users`,
    inboxes: (accountId) => `/api/v1/accounts/${accountId}/inboxes`,
    conversations: (accountId) => `/api/v1/accounts/${accountId}/conversations`,
    contacts: (accountId) => `/api/v1/accounts/${accountId}/contacts`,
    messages: (accountId, conversationId) =>
      `/api/v1/accounts/${accountId}/conversations/${conversationId}/messages`,
    reports: (accountId) => `/api/v1/accounts/${accountId}/reports`,
    teams: (accountId) => `/api/v1/accounts/${accountId}/teams`,
    labels: (accountId) => `/api/v1/accounts/${accountId}/labels`,
    customAttributes: (accountId) => `/api/v1/accounts/${accountId}/custom_attributes`,
    webhooks: (accountId) => `/api/v1/accounts/${accountId}/webhooks`
  },

  // Default settings for new accounts
  defaults: {
    locale: 'es',
    timezone: 'America/Argentina/Buenos_Aires',
    features: {
      auto_resolve_duration: 40,
      email_collect_box: true,
      help_center: false
    }
  }
};
