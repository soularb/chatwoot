import axios from 'axios';
import { chatwootConfig } from '../../config/chatwoot.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middlewares/errorHandler.js';

class ChatwootService {
  constructor() {
    this.apiUrl = chatwootConfig.apiUrl;
    this.accessToken = chatwootConfig.accessToken;

    // Crear instancia de axios con configuración base
    this.client = axios.create({
      baseURL: this.apiUrl,
      headers: {
        'api_access_token': this.accessToken,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    // Interceptor para logging
    this.client.interceptors.request.use(
      (config) => {
        logger.debug(`Chatwoot API Request: ${config.method.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        logger.error('Chatwoot API Request Error:', error);
        return Promise.reject(error);
      }
    );

    this.client.interceptors.response.use(
      (response) => {
        logger.debug(`Chatwoot API Response: ${response.status} ${response.config.url}`);
        return response;
      },
      (error) => {
        logger.error('Chatwoot API Error:', {
          url: error.config?.url,
          status: error.response?.status,
          data: error.response?.data
        });
        return Promise.reject(this.handleError(error));
      }
    );
  }

  handleError(error) {
    if (error.response) {
      const { status, data } = error.response;
      return new AppError(
        data.message || 'Chatwoot API error',
        status,
        data
      );
    } else if (error.request) {
      return new AppError('No response from Chatwoot API', 503);
    } else {
      return new AppError(error.message, 500);
    }
  }

  // ==================== ACCOUNTS ====================

  /**
   * Crear una nueva cuenta en Chatwoot
   */
  async createAccount(data) {
    try {
      const response = await this.client.post(chatwootConfig.endpoints.platformAccounts, {
        name: data.name,
        locale: data.locale || chatwootConfig.defaults.locale,
        ...data
      });

      logger.info(`Chatwoot account created: ${response.data.id} - ${data.name}`);
      return response.data;
    } catch (error) {
      logger.error('Error creating Chatwoot account:', error);
      throw error;
    }
  }

  /**
   * Obtener información de una cuenta
   */
  async getAccount(accountId) {
    try {
      const response = await this.client.get(
        `${chatwootConfig.endpoints.platformAccounts}/${accountId}`
      );
      return response.data;
    } catch (error) {
      logger.error(`Error getting Chatwoot account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Actualizar una cuenta
   */
  async updateAccount(accountId, data) {
    try {
      const response = await this.client.patch(
        `${chatwootConfig.endpoints.platformAccounts}/${accountId}`,
        data
      );
      logger.info(`Chatwoot account updated: ${accountId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error updating Chatwoot account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Eliminar una cuenta
   */
  async deleteAccount(accountId) {
    try {
      await this.client.delete(
        `${chatwootConfig.endpoints.platformAccounts}/${accountId}`
      );
      logger.info(`Chatwoot account deleted: ${accountId}`);
      return { success: true };
    } catch (error) {
      logger.error(`Error deleting Chatwoot account ${accountId}:`, error);
      throw error;
    }
  }

  // ==================== USERS ====================

  /**
   * Crear un usuario en una cuenta
   */
  async createUser(accountId, data) {
    try {
      const response = await this.client.post(
        chatwootConfig.endpoints.users(accountId),
        {
          name: data.name,
          email: data.email,
          password: data.password,
          role: data.role || 'agent',
          availability: data.availability || 'online',
          ...data
        }
      );

      logger.info(`Chatwoot user created: ${response.data.id} in account ${accountId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error creating Chatwoot user in account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Obtener usuarios de una cuenta
   */
  async getUsers(accountId) {
    try {
      const response = await this.client.get(
        chatwootConfig.endpoints.users(accountId)
      );
      return response.data;
    } catch (error) {
      logger.error(`Error getting Chatwoot users for account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Actualizar un usuario
   */
  async updateUser(accountId, userId, data) {
    try {
      const response = await this.client.patch(
        `${chatwootConfig.endpoints.users(accountId)}/${userId}`,
        data
      );
      logger.info(`Chatwoot user updated: ${userId} in account ${accountId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error updating Chatwoot user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Eliminar un usuario
   */
  async deleteUser(accountId, userId) {
    try {
      await this.client.delete(
        `${chatwootConfig.endpoints.users(accountId)}/${userId}`
      );
      logger.info(`Chatwoot user deleted: ${userId} from account ${accountId}`);
      return { success: true };
    } catch (error) {
      logger.error(`Error deleting Chatwoot user ${userId}:`, error);
      throw error;
    }
  }

  // ==================== INBOXES ====================

  /**
   * Crear un inbox (canal)
   */
  async createInbox(accountId, data) {
    try {
      const response = await this.client.post(
        chatwootConfig.endpoints.inboxes(accountId),
        data
      );

      logger.info(`Chatwoot inbox created: ${response.data.id} in account ${accountId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error creating Chatwoot inbox in account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Obtener inboxes de una cuenta
   */
  async getInboxes(accountId) {
    try {
      const response = await this.client.get(
        chatwootConfig.endpoints.inboxes(accountId)
      );
      return response.data;
    } catch (error) {
      logger.error(`Error getting Chatwoot inboxes for account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Obtener un inbox específico
   */
  async getInbox(accountId, inboxId) {
    try {
      const response = await this.client.get(
        `${chatwootConfig.endpoints.inboxes(accountId)}/${inboxId}`
      );
      return response.data;
    } catch (error) {
      logger.error(`Error getting Chatwoot inbox ${inboxId}:`, error);
      throw error;
    }
  }

  /**
   * Actualizar un inbox
   */
  async updateInbox(accountId, inboxId, data) {
    try {
      const response = await this.client.patch(
        `${chatwootConfig.endpoints.inboxes(accountId)}/${inboxId}`,
        data
      );
      logger.info(`Chatwoot inbox updated: ${inboxId} in account ${accountId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error updating Chatwoot inbox ${inboxId}:`, error);
      throw error;
    }
  }

  // ==================== CONVERSATIONS ====================

  /**
   * Obtener conversaciones
   */
  async getConversations(accountId, params = {}) {
    try {
      const response = await this.client.get(
        chatwootConfig.endpoints.conversations(accountId),
        { params }
      );
      return response.data;
    } catch (error) {
      logger.error(`Error getting conversations for account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Obtener una conversación específica
   */
  async getConversation(accountId, conversationId) {
    try {
      const response = await this.client.get(
        `${chatwootConfig.endpoints.conversations(accountId)}/${conversationId}`
      );
      return response.data;
    } catch (error) {
      logger.error(`Error getting conversation ${conversationId}:`, error);
      throw error;
    }
  }

  /**
   * Crear un mensaje en una conversación
   */
  async createMessage(accountId, conversationId, data) {
    try {
      const response = await this.client.post(
        chatwootConfig.endpoints.messages(accountId, conversationId),
        data
      );
      return response.data;
    } catch (error) {
      logger.error(`Error creating message in conversation ${conversationId}:`, error);
      throw error;
    }
  }

  /**
   * Actualizar una conversación
   */
  async updateConversation(accountId, conversationId, data) {
    try {
      const response = await this.client.patch(
        `${chatwootConfig.endpoints.conversations(accountId)}/${conversationId}`,
        data
      );
      return response.data;
    } catch (error) {
      logger.error(`Error updating conversation ${conversationId}:`, error);
      throw error;
    }
  }

  // ==================== CONTACTS ====================

  /**
   * Obtener contactos
   */
  async getContacts(accountId, params = {}) {
    try {
      const response = await this.client.get(
        chatwootConfig.endpoints.contacts(accountId),
        { params }
      );
      return response.data;
    } catch (error) {
      logger.error(`Error getting contacts for account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Crear un contacto
   */
  async createContact(accountId, data) {
    try {
      const response = await this.client.post(
        chatwootConfig.endpoints.contacts(accountId),
        data
      );
      logger.info(`Contact created in account ${accountId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error creating contact in account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Actualizar un contacto
   */
  async updateContact(accountId, contactId, data) {
    try {
      const response = await this.client.patch(
        `${chatwootConfig.endpoints.contacts(accountId)}/${contactId}`,
        data
      );
      return response.data;
    } catch (error) {
      logger.error(`Error updating contact ${contactId}:`, error);
      throw error;
    }
  }

  // ==================== REPORTS ====================

  /**
   * Obtener reportes de una cuenta
   */
  async getReports(accountId, params = {}) {
    try {
      const response = await this.client.get(
        chatwootConfig.endpoints.reports(accountId),
        { params }
      );
      return response.data;
    } catch (error) {
      logger.error(`Error getting reports for account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Obtener resumen de reportes
   */
  async getReportsSummary(accountId, params = {}) {
    try {
      const response = await this.client.get(
        `${chatwootConfig.endpoints.reports(accountId)}/summary`,
        { params }
      );
      return response.data;
    } catch (error) {
      logger.error(`Error getting reports summary for account ${accountId}:`, error);
      throw error;
    }
  }

  // ==================== TEAMS ====================

  /**
   * Obtener equipos
   */
  async getTeams(accountId) {
    try {
      const response = await this.client.get(
        chatwootConfig.endpoints.teams(accountId)
      );
      return response.data;
    } catch (error) {
      logger.error(`Error getting teams for account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Crear un equipo
   */
  async createTeam(accountId, data) {
    try {
      const response = await this.client.post(
        chatwootConfig.endpoints.teams(accountId),
        data
      );
      logger.info(`Team created in account ${accountId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error creating team in account ${accountId}:`, error);
      throw error;
    }
  }

  // ==================== WEBHOOKS ====================

  /**
   * Crear un webhook
   */
  async createWebhook(accountId, data) {
    try {
      const response = await this.client.post(
        chatwootConfig.endpoints.webhooks(accountId),
        data
      );
      logger.info(`Webhook created in account ${accountId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error creating webhook in account ${accountId}:`, error);
      throw error;
    }
  }

  /**
   * Obtener webhooks
   */
  async getWebhooks(accountId) {
    try {
      const response = await this.client.get(
        chatwootConfig.endpoints.webhooks(accountId)
      );
      return response.data;
    } catch (error) {
      logger.error(`Error getting webhooks for account ${accountId}:`, error);
      throw error;
    }
  }
}

// Exportar instancia singleton
export default new ChatwootService();
