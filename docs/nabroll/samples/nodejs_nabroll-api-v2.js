/**
 * nabroll-api-v2.js — Node.js / JavaScript client for the NABRoll API v2.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * INSTALLATION
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   npm install axios        # or use node-fetch / undici — swap in httpGet/httpPost
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * USAGE
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   const NabrollApiV2 = require('./nabroll-api-v2');
 *
 *   const nabroll = new NabrollApiV2({
 *     baseUrl:   'https://api.nabroll.com.ng',
 *     apiKey:    process.env.NABROLL_API_KEY,
 *     apiSecret: process.env.NABROLL_API_SECRET,
 *   });
 *
 *   // M2M (server-to-server)
 *   await nabroll.loginM2M();
 *   const balance = await nabroll.walletBalance();
 *
 *   // User login
 *   await nabroll.loginUser('alice', 'P@ssw0rd!');
 *   await nabroll.verifyTfa('123456');
 *   const result = await nabroll.approveSchedule('BATCH-001');
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * TOKEN STORAGE
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * By default tokens are stored in memory (this._token). For multi-process /
 * serverless deployments, pass a custom store:
 *
 *   const nabroll = new NabrollApiV2({
 *     ...config,
 *     tokenStore: {
 *       async get()         { return redis.get('nabroll:token'); },
 *       async set(token, ttl) { await redis.setex('nabroll:token', ttl, token); },
 *       async del()         { await redis.del('nabroll:token'); },
 *     }
 *   });
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * RESPONSE SHAPE
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   {
 *     success:  true | false,
 *     status:   'SUCCESSFUL' | 'INVALID' | …,
 *     code:     '00' | '03' | …,
 *     message:  '…',
 *     data:     { … },
 *     _http:    200,
 *   }
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * REQUIREMENTS:  Node 18+  |  axios ^1.x  (or compatible fetch library)
 *
 * @package nabroll/nodejs-client
 * @version 1.0.0
 */

'use strict';

const axios = require('axios');

class NabrollApiV2 {
  /**
   * @param {object} config
   * @param {string} config.baseUrl     NABRoll host, no trailing slash
   * @param {string} config.apiKey      organizations.api_key
   * @param {string} config.apiSecret   organizations.api_secret_key
   * @param {number} [config.timeout=30000]  ms
   * @param {object} [config.tokenStore]     Custom token store (see above)
   */
  constructor(config = {}) {
    this._baseUrl   = (config.baseUrl   || '').replace(/\/$/, '');
    this._apiKey    = config.apiKey    || '';
    this._apiSecret = config.apiSecret || '';
    this._timeout   = config.timeout   || 30_000;
    this._store     = config.tokenStore || this._memoryStore();
    this._oneShotTfa = null;
  }

  // ===========================================================================
  // AUTH
  // ===========================================================================

  /** M2M login — HMAC mint (secret never POSTed); body {}. */
  async loginM2M() {
    const res = await this._hmacMint('POST', '/api/v2/auth/m2m', {});
    await this._cacheToken(res);
    return res;
  }

  /** User login — HMAC + username + md5(pwd). Returns token with TFA pending. */
  async loginUser(username, password) {
    const res = await this._hmacMint('POST', '/api/v2/auth/login', {
      username: String(username || '').toLowerCase().trim(),
      pwd: this._wirePwdMd5(password),
    });
    await this._cacheToken(res);
    return res;
  }

  /**
   * Integrator auto-login — HMAC + username + userid (no password).
   * Same user JWT as loginUser(); TFA still via verifyTfa() at approvals.
   */
  async loginUserAuto(username, userId) {
    const res = await this._hmacMint('POST', '/api/v2/auth/user-auto-login', {
      username: String(username || '').toLowerCase().trim(),
      userid: Number(userId),
    });
    await this._cacheToken(res);
    return res;
  }

  /** Elevate the current token with a TOTP code. */
  async verifyTfa(code) {
    const res = await this._call('POST', '/api/v2/auth/tfa-verify', null, { tfaCode: String(code) });
    await this._cacheToken(res);
    return res;
  }

  /**
   * Queue a one-shot TFA code (X-TFA-Code header) for the very next request.
   * Avoids rotating the token when performing a single sensitive action.
   */
  setOneShotTfa(code) {
    this._oneShotTfa = String(code);
    return this;
  }

  /** Re-validate password to refresh the 24-hour `prv` gate. */
  async revalidatePassword(password) {
    const res = await this._call('POST', '/api/v2/auth/revalidate-password', null, { pwd: password });
    await this._cacheToken(res);
    return res;
  }

  /** Rotate the current token (get a fresh one, revoke the old). */
  async refresh() {
    const res = await this._call('POST', '/api/v2/auth/refresh');
    await this._cacheToken(res);
    return res;
  }

  /** Revoke token and clear local store. */
  async logout() {
    const res = await this._call('POST', '/api/v2/auth/logout');
    await this._store.del();
    return res;
  }

  async me() { return this._get('/api/v2/auth/me'); }

  // ===========================================================================
  // COLLECTIONS
  // ===========================================================================

  async listCollections(filters = {}, page = 1, perPage = 25) {
    return this._get('/api/v2/collections', { ...filters, page, per_page: perPage });
  }

  async collectionsSummary(from = null, to = null) {
    return this._get('/api/v2/collections/summary', this._compact({ from, to }));
  }

  async readCollection(id) {
    return this._get(`/api/v2/collections/${id}`);
  }

  // ===========================================================================
  // ORGANISATIONS
  // ===========================================================================

  async orgProfile()         { return this._get('/api/v2/org/profile'); }
  async orgSubOrgs()          { return this._get('/api/v2/org/sub-orgs'); }
  async orgPaymentMethods()   { return this._get('/api/v2/org/payment-methods'); }
  async orgBanks()            { return this._get('/api/v2/org/banks'); }

  // ===========================================================================
  // BANKS DIRECTORY
  // ===========================================================================

  async listBanks(filters = {}, page = 1, perPage = 50) {
    return this._get('/api/v2/banks', { ...filters, page, per_page: perPage });
  }

  async readBank(bankCode) {
    return this._get(`/api/v2/banks/${encodeURIComponent(bankCode)}`);
  }

  // ===========================================================================
  // SETTLEMENTS
  // ===========================================================================

  async listSettlements(filters = {}, page = 1, perPage = 25) {
    return this._get('/api/v2/settlements', { ...filters, page, per_page: perPage });
  }

  async readSettlement(id) {
    return this._get(`/api/v2/settlements/${encodeURIComponent(id)}`);
  }

  // ===========================================================================
  // ACCOUNT SELF-SERVICE
  // ===========================================================================

  async accountProfile()                  { return this._get('/api/v2/account/profile'); }
  async updateAccountProfile(data)        { return this._post('/api/v2/account/profile', data); }
  async tfaStatus()                       { return this._get('/api/v2/account/tfa-status'); }

  /** Requires TFA — call verifyTfa() or setOneShotTfa() first. */
  async changePassword(currentPwd, newPwd) {
    return this._post('/api/v2/account/change-password', { current_pwd: currentPwd, new_pwd: newPwd });
  }

  // ===========================================================================
  // CLIENT WALLETS
  // ===========================================================================

  async listClientWallets(page = 1, perPage = 25) {
    return this._get('/api/v2/client-wallets', { page, per_page: perPage });
  }

  async createClientWallet(data)          { return this._post('/api/v2/client-wallets', data); }

  async readClientWallet(id) {
    return this._get(`/api/v2/client-wallets/${encodeURIComponent(id)}`);
  }

  async clientWalletHistory(id, filters = {}, page = 1, perPage = 25) {
    return this._get(`/api/v2/client-wallets/${encodeURIComponent(id)}/history`,
      { ...filters, page, per_page: perPage });
  }

  // ===========================================================================
  // PAYMENTS — BANK ACCOUNTS
  // ===========================================================================

  async listBankAccounts(page = 1, perPage = 25) {
    return this._get('/api/v2/payments/bank-accounts', { page, per_page: perPage });
  }

  async createBankAccount(data)           { return this._post('/api/v2/payments/bank-accounts', data); }
  async approveBankAccount(id)            { return this._post(`/api/v2/payments/bank-accounts/${id}/approve`); }
  async revokeBankAccount(id)             { return this._post(`/api/v2/payments/bank-accounts/${id}/revoke`); }
  async listPaymentMethods()              { return this._get('/api/v2/payments/payment-methods'); }

  // ===========================================================================
  // PAYMENTS — SCHEDULES
  // ===========================================================================

  async listSchedules(page = 1, perPage = 25, status = null) {
    return this._get('/api/v2/payments/schedules',
      this._compact({ page, per_page: perPage, status }));
  }

  async createSchedule(data)              { return this._post('/api/v2/payments/schedules', data); }
  async readSchedule(batchId)             { return this._get(`/api/v2/payments/schedules/${batchId}`); }
  async pendingSchedules()                { return this._get('/api/v2/payments/schedules/pending'); }
  async submitSchedule(batchId)           { return this._post(`/api/v2/payments/schedules/${batchId}/submit`); }
  /** Requires TFA. Pending/Partial Approval; final level queues NIBSS convert. */
  async approveSchedule(batchId)          { return this._post(`/api/v2/payments/schedules/${batchId}/approve`); }
  /** Draft hard-delete only. For Pending+ use rejectSchedule(). */
  async cancelSchedule(batchId)           { return this._post(`/api/v2/payments/schedules/${batchId}/cancel`); }
  /**
   * Soft-reject Pending / Partial Approval (whole schedule or selected item_ids).
   * @param {string} batchId
   * @param {string} reason
   * @param {number[]|null} [itemIds]
   */
  async rejectSchedule(batchId, reason, itemIds = null) {
    const body = { reason: String(reason || '') };
    if (Array.isArray(itemIds) && itemIds.length) {
      body.item_ids = itemIds.map((n) => Number(n)).filter((n) => n > 0);
    }
    return this._post(`/api/v2/payments/schedules/${batchId}/reject`, body);
  }

  async listScheduleItems(batchId, page = 1, perPage = 50) {
    return this._get(`/api/v2/payments/schedules/${batchId}/items`, { page, per_page: perPage });
  }

  async addScheduleItem(batchId, data)    { return this._post(`/api/v2/payments/schedules/${batchId}/items`, data); }
  async deleteScheduleItem(batchId, itemId) {
    return this._post(`/api/v2/payments/schedules/${batchId}/items/${itemId}/delete`);
  }

  // ===========================================================================
  // PAYMENTS — DISBURSEMENTS
  // ===========================================================================

  async listDisbursements(page = 1, perPage = 25, status = null) {
    return this._get('/api/v2/payments/disbursements',
      this._compact({ page, per_page: perPage, status }));
  }

  async readDisbursement(id)              { return this._get(`/api/v2/payments/disbursements/${id}`); }
  async requeryDisbursement(id)           { return this._post(`/api/v2/payments/disbursements/${id}/requery`); }
  async cancelDisbursement(id)            { return this._post(`/api/v2/payments/disbursements/${id}/cancel`); }

  // ===========================================================================
  // WALLETS
  // ===========================================================================

  async walletBalance(currency = 'NGN')   { return this._get('/api/v2/wallets/balance', { currency }); }

  async walletHistory(filters = {}, limit = 50, offset = 0) {
    return this._get('/api/v2/wallets/history',
      this._compact({ ...filters, limit, offset }));
  }

  async walletFinancialServices()         { return this._get('/api/v2/wallets/financial-services'); }
  async walletCredit(data)                { return this._post('/api/v2/wallets/credit',   data); }
  async walletDebit(data)                 { return this._post('/api/v2/wallets/debit',    data); }
  async walletCharge(data)                { return this._post('/api/v2/wallets/charge',   data); }
  async walletHold(data)                  { return this._post('/api/v2/wallets/hold',     data); }
  async walletRelease(data)               { return this._post('/api/v2/wallets/release',  data); }
  /** Requires TFA. */
  async walletTransfer(data)              { return this._post('/api/v2/wallets/transfer', data); }
  /** Requires TFA. */
  async walletReverse(data)               { return this._post('/api/v2/wallets/reverse',  data); }

  // ===========================================================================
  // VERIFY
  // ===========================================================================

  async verifyAccountName(bankCode, acctNo) { return this._get('/api/v2/verify/account-name', { bankCode, acctNo }); }
  async verifyNuban(bankCode, acctNo)       { return this._get('/api/v2/verify/nuban', { bankCode, acctNo }); }
  async verifyNin(nin)                      { return this._get('/api/v2/verify/nin', { nin }); }
  async verifyBvn(bvn)                      { return this._post('/api/v2/verify/bvn', { bvn }); }
  async verifyBvnFull(bvn, dob)             { return this._post('/api/v2/verify/bvn/full', { bvn, dob }); }
  async verifyTin(tin)                      { return this._get('/api/v2/verify/tin', { tin }); }

  // ===========================================================================
  // VAS
  // ===========================================================================

  async lookupElectricity(disco, meter, vendType = 'PREPAID') {
    return this._get('/api/v2/vas/electricity/lookup', { disco, meter, vendType });
  }

  async purchaseElectricity(data)         { return this._post('/api/v2/vas/electricity/purchase', data); }
  async purchaseAirtime(data)             { return this._post('/api/v2/vas/airtime/purchase',     data); }
  async purchaseData(data)                { return this._post('/api/v2/vas/data/purchase',        data); }

  async lookupCable(provider, smartcard) {
    return this._get('/api/v2/vas/cable/lookup', { provider, smartcard });
  }

  async purchaseCable(data)               { return this._post('/api/v2/vas/cable/purchase', data); }
  async vasHistory(page = 1, perPage = 25){ return this._get('/api/v2/vas/history', { page, per_page: perPage }); }

  // ===========================================================================
  // INTERNALS
  // ===========================================================================

  async _get(path, query = {}) {
    return this._call('GET', path, query, null);
  }

  async _post(path, body = {}) {
    return this._call('POST', path, null, body);
  }

  _wirePwdMd5(pwd) {
    const s = String(pwd || '');
    if (/^[a-f0-9]{32}$/i.test(s)) return s.toLowerCase();
    const crypto = require('crypto');
    return crypto.createHash('md5').update(s, 'utf8').digest('hex');
  }

  _hmacMintHeaders(method, path, rawBody) {
    const crypto = require('crypto');
    const ts = String(Math.floor(Date.now() / 1000));
    const nonce = crypto.randomBytes(16).toString('hex');
    const bodyHash = crypto.createHash('sha256').update(rawBody || '', 'utf8').digest('hex');
    const sts = [ts, nonce, String(method).toUpperCase(), path, bodyHash].join('\n');
    const sig = crypto.createHmac('sha256', this._apiSecret).update(sts, 'utf8').digest('hex');
    return {
      'X-Api-Key': this._apiKey,
      'X-Api-Timestamp': ts,
      'X-Api-Nonce': nonce,
      'X-Api-Signature': sig,
    };
  }

  async _hmacMint(method, path, body) {
    const rawBody = body && Object.keys(body).length === 0 ? '{}' : JSON.stringify(body);
    const hmac = this._hmacMintHeaders(method, path, rawBody);
    return this._call(method, path, null, rawBody, false, hmac);
  }

  async _call(method, path, query, body, withAuth = true, extraHeaders = null) {
    if (!this._baseUrl) throw new Error('NabrollApiV2: baseUrl not configured');

    const headers = { Accept: 'application/json', 'X-Api-Version': 'v2', ...(extraHeaders || {}) };

    if (withAuth) {
      const token = await this._store.get();
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (this._oneShotTfa) {
        headers['X-TFA-Code'] = this._oneShotTfa;
        this._oneShotTfa = null;
      }
    }

    const url = this._baseUrl + path;
    const config = { method, url, headers, timeout: this._timeout };
    if (query && Object.keys(query).length) {
      config.params = Object.fromEntries(
        Object.entries(query).filter(([, v]) => v !== null && v !== undefined && v !== '')
      );
    }
    if (body !== null && body !== undefined) {
      config.data = typeof body === 'string' ? body : body;
      headers['Content-Type'] = 'application/json';
      if (typeof body === 'string') {
        config.transformRequest = [(d) => d];
      }
    }

    try {
      const response = await axios(config);
      const data = response.data;
      if (typeof data === 'object') data._http = response.status;
      return data;
    } catch (err) {
      if (err.response) {
        const data = err.response.data || {};
        data._http = err.response.status;
        return data;
      }
      return { success: false, message: err.message, _http: 0, data: {} };
    }
  }

  async _cacheToken(res) {
    if (res?.data?.access_token) {
      const ttl = Math.max(60, (res.data.expires_in || 900) - 100);
      await this._store.set(res.data.access_token, ttl);
    }
  }

  /** Default in-memory token store. Not suitable for clustered deployments. */
  _memoryStore() {
    let _token = null;
    let _expiresAt = 0;
    return {
      async get()            { return (_token && Date.now() < _expiresAt * 1000) ? _token : null; },
      async set(token, ttl)  { _token = token; _expiresAt = Math.floor(Date.now() / 1000) + ttl; },
      async del()            { _token = null; _expiresAt = 0; },
    };
  }

  /** Remove null/undefined/empty-string values from an object. */
  _compact(obj) {
    return Object.fromEntries(
      Object.entries(obj).filter(([, v]) => v !== null && v !== undefined && v !== '')
    );
  }
}

module.exports = NabrollApiV2;
