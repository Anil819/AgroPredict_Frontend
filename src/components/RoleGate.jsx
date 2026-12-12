import React from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import { hasMinRole } from '@/utils/roles'

/**
 * RoleGate — conditionally renders children based on role.
 *
 * Props:
 *   minRole  {string}  – minimum role required  (checks hierarchy)
 *   roles    {string[]}– explicit allowed roles  (exact match list)
 *   feature  {string}  – PERMISSIONS key to check
 *   fallback {ReactNode}– what to render when access is denied (default: null)
 *
 * Examples:
 *   <RoleGate minRole="Agriculture Professional">
 *     <ReportsSection />
 *   </RoleGate>
 *
 *   <RoleGate feature="ADMIN_PANEL" fallback={<AccessDenied />}>
 *     <AdminPanel />
 *   </RoleGate>
 *
 *   <RoleGate roles={['Admin', 'Agriculture Professional']}>
 *     <ExportButton />
 *   </RoleGate>
 */
const RoleGate = ({ children, minRole, roles, feature, fallback = null }) => {
  const { role, can } = usePermissions()

  let allowed = true

  if (feature) {
    allowed = can(feature)
  } else if (minRole) {
    allowed = hasMinRole(role, minRole)
  } else if (roles && roles.length > 0) {
    allowed = roles.includes(role)
  }

  return allowed ? <>{children}</> : <>{fallback}</>
}

export default RoleGate
