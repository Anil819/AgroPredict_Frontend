import { useAuth } from '@/context/AuthContext'
import { ADMIN_MODULES, resolveRole, can, ROLE_META, ROLES } from '@/utils/roles'

/**
 * usePermissions — role-based access hook
 *
 * Returns:
 *   role        – canonical role string ('Admin', 'Agriculture Professional', 'Farmer')
 *   roleMeta    – { label, color, icon, description } for UI display
 *   isAdmin     – boolean (true ONLY for Admin)
 *   isPro       – boolean (true ONLY for Agriculture Professional)
 *   isFarmer    – boolean (true for Farmer)
 *   can(feature)– boolean checking whether user's role can access feature
 */
export function usePermissions() {
  const { user } = useAuth()
  const role = resolveRole(user)
  const isModuleManager = role === ROLES.ADMIN && user?.accountType !== ROLES.ADMIN && user?.role !== 'admin'
  const assignedModules = (user?.adminPermissions || []).map(permission => ADMIN_MODULES.find(module => module.key === permission)?.label).filter(Boolean)
  const roleMeta = isModuleManager
    ? {
        ...ROLE_META[ROLES.ADMIN],
        label: assignedModules.length === 1 ? assignedModules[0] : 'Module Manager',
        description: assignedModules.join(', '),
      }
    : ROLE_META[role] ?? ROLE_META[ROLES.FARMER]

  return {
    role,
    roleMeta,
    isAdmin: role === ROLES.ADMIN,
    isSuperAdmin: role === ROLES.ADMIN && !isModuleManager,
    isFarmer: role === ROLES.FARMER,
    can: (feature) => can(user, feature),
  }
}
