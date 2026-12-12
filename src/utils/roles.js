/**
 * Role-Based Access Control (RBAC) — AgroPredict AI
 *
 * Roles (accountType values):
 *   Admin   → System administration only (users, reports, content, settings, model oversight).
 *             Admin does NOT consume prediction models.
 *   Farmer  → Agricultural end-user (runs prediction models, views weather, receives notifications).
 */

export const ROLES = {
  ADMIN: 'Admin',
  FARMER: 'Farmer',
}

export const ADMIN_MODULES = [
  { key: 'schemes', label: 'Scheme Manager' },
  { key: 'mandi', label: 'Mandi Manager' },
  { key: 'marketplace', label: 'Marketplace Manager' },
  { key: 'rental', label: 'Rental Manager' },
  { key: 'community', label: 'Community Moderator' },
  { key: 'finance', label: 'Finance Manager' },
  { key: 'voice', label: 'System Manager' },
]

/**
 * Resolve a canonical role string from a user object.
 */
export function resolveRole(user) {
  if (!user) return null
  if (user.role === 'admin' || user.accountType === ROLES.ADMIN || user.adminPermissions?.length > 0) return ROLES.ADMIN
  return ROLES.FARMER
}

/**
 * Feature permission map.
 * Each feature explicitly defines which roles are permitted to access it.
 *
 * NOTE: Admin has STRICTLY administrative functions and does NOT consume
 * the end-user prediction models.
 */
export const PERMISSIONS = {
  // ── End-user prediction models (Farmers ONLY) ──
  CROP_PREDICTION:    [ROLES.FARMER],
  SOIL_ANALYSIS:      [ROLES.FARMER],
  WEATHER:            [ROLES.FARMER],
  DISEASE_DETECTION:  [ROLES.FARMER],
  YIELD_PREDICTION:   [ROLES.FARMER],
  IRRIGATION:         [ROLES.FARMER],
  PROFIT_PREDICTION:  [ROLES.FARMER],
  PREDICTION_HISTORY: [ROLES.FARMER],
  CHATBOT:            [ROLES.FARMER],
  DASHBOARD_FARMER:   [ROLES.FARMER],

  // ── Content & Media ──
  VIDEOS:             [ROLES.FARMER, ROLES.ADMIN],
  VIDEO_UPLOAD:       [ROLES.ADMIN],
  PHOTO_UPLOAD:       [ROLES.ADMIN],

  // ── Pan-India Platform Modules ──
  AGRO_SAHAY:         [ROLES.FARMER, ROLES.ADMIN],
  AGRO_SAHAY_ADMIN:   [ROLES.ADMIN],
  AGRO_MANDI:         [ROLES.FARMER, ROLES.ADMIN],
  AGRO_MANDI_ADMIN:   [ROLES.ADMIN],
  AGRO_FINANCE:       [ROLES.FARMER, ROLES.ADMIN],
  AGRO_FINANCE_ADMIN: [ROLES.ADMIN],
  AGRO_MARKET:        [ROLES.FARMER, ROLES.ADMIN],
  AGRO_MARKET_ADMIN:  [ROLES.ADMIN],
  AGRO_RENT:          [ROLES.FARMER, ROLES.ADMIN],
  AGRO_RENT_ADMIN:    [ROLES.ADMIN],
  AGRO_COMMUNITY:     [ROLES.FARMER, ROLES.ADMIN],
  AGRO_COMMUNITY_ADMIN: [ROLES.ADMIN],
  AGRO_VOICE_ADMIN:   [ROLES.ADMIN],

  // ── Reports ──
  REPORTS:            [ROLES.FARMER, ROLES.ADMIN],
  REPORTS_GENERATE:   [ROLES.FARMER],
  REPORTS_MANAGE:     [ROLES.ADMIN],

  // ── Advisories & Notifications ──
  BROADCAST_ALERT:    [ROLES.ADMIN],

  // ── Administration Only (Admin) ──
  ADMIN_PANEL:        [ROLES.ADMIN],
  USER_MANAGEMENT:    [ROLES.ADMIN],
  SYSTEM_SETTINGS:    [ROLES.ADMIN],
  MODEL_MANAGEMENT:   [ROLES.ADMIN],
  CONTENT_MANAGE:     [ROLES.ADMIN],
  DELETE_USER:        [ROLES.ADMIN],
  ANALYTICS:          [ROLES.ADMIN],
  ADMIN_OVERVIEW:     [ROLES.ADMIN],
}

/**
 * Check whether a user's role satisfies a feature requirement.
 */
export function can(user, feature) {
  const userRole = resolveRole(user)
  if (!userRole) return false

  const allowedRoles = PERMISSIONS[feature]
  if (!allowedRoles) return true // Allow unmapped features by default

  if (!allowedRoles.includes(userRole)) return false

  const modulePermission = {
    AGRO_SAHAY_ADMIN: 'schemes',
    AGRO_MANDI_ADMIN: 'mandi',
    AGRO_MARKET_ADMIN: 'marketplace',
    AGRO_RENT_ADMIN: 'rental',
    AGRO_FINANCE_ADMIN: 'finance',
    AGRO_COMMUNITY_ADMIN: 'community',
    AGRO_VOICE_ADMIN: 'voice',
  }[feature]
  if (modulePermission && user.accountType !== ROLES.ADMIN && user.role !== 'admin') {
    return user.adminPermissions?.includes(modulePermission) || false
  }

  if (feature === 'ADMIN_PANEL' || feature === 'ADMIN_OVERVIEW') {
    return user.accountType === ROLES.ADMIN || user.role === 'admin' || user.adminPermissions?.length > 0
  }

  return true
}

/**
 * Legacy hierarchy helper.
 */
export function hasMinRole(userRole, minRole) {
  const hierarchy = [ROLES.FARMER, ROLES.ADMIN]
  const userIdx = hierarchy.indexOf(userRole)
  const minIdx = hierarchy.indexOf(minRole)
  if (userIdx === -1 || minIdx === -1) return false
  return userIdx >= minIdx
}

/** Role metadata for UI badges */
export const ROLE_META = {
  [ROLES.ADMIN]: {
    label: 'Admin',
    color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border border-red-200 dark:border-red-800',
    icon: '🛡️',
    description: 'System Administration & Platform Oversight',
  },
  [ROLES.FARMER]: {
    label: 'Farmer',
    color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border border-green-200 dark:border-green-800',
    icon: '🌾',
    description: 'Farmer & Agricultural Producer',
  },
}
