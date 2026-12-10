import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { superAdminGuard } from './core/guards/super-admin.guard';
import { accountsViewGuard } from './core/auth/permission.guard';
import { auditViewGuard } from './core/auth/audit.guard';
import { unsavedChangesGuard } from './core/guards/unsaved-changes.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./core/layout/layout.component').then((m) => m.LayoutComponent),
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'zaakiy',
        loadComponent: () =>
          import('./features/zaakiy/zaakiy.component').then((m) => m.ZaakiyComponent),
      },
      {
        path: 'about-zaakiy',
        loadComponent: () =>
          import('./features/zaakiy/about-zaakiy.component').then((m) => m.AboutZaakiyComponent),
      },
      {
        path: 'faq',
        loadComponent: () => import('./features/help/faq.component').then((m) => m.FaqComponent),
      },
      {
        path: 'about',
        loadComponent: () =>
          import('./features/help/about.component').then((m) => m.AboutComponent),
      },
      // Customers
      {
        path: 'customers',
        loadComponent: () =>
          import('./features/customers/customers-list.component').then(
            (m) => m.CustomersListComponent,
          ),
      },
      {
        path: 'customers/owners',
        loadComponent: () =>
          import('./features/customers/customers-list.component').then(
            (m) => m.CustomersListComponent,
          ),
      },
      {
        path: 'customers/owners/new',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/customers/customer-form.component').then(
            (m) => m.CustomerFormComponent,
          ),
      },
      {
        path: 'customers/owners/:id/edit',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/customers/customer-form.component').then(
            (m) => m.CustomerFormComponent,
          ),
      },
      {
        path: 'customers/tenants',
        loadComponent: () =>
          import('./features/customers/customers-list.component').then(
            (m) => m.CustomersListComponent,
          ),
      },
      {
        path: 'customers/tenants/new',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/customers/customer-form.component').then(
            (m) => m.CustomerFormComponent,
          ),
      },
      {
        path: 'customers/tenants/:id/edit',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/customers/customer-form.component').then(
            (m) => m.CustomerFormComponent,
          ),
      },
      {
        path: 'customers/vendors',
        loadComponent: () =>
          import('./features/customers/customers-list.component').then(
            (m) => m.CustomersListComponent,
          ),
      },
      {
        path: 'customers/vendors/new',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/customers/customer-form.component').then(
            (m) => m.CustomerFormComponent,
          ),
      },
      {
        path: 'customers/vendors/:id/edit',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/customers/customer-form.component').then(
            (m) => m.CustomerFormComponent,
          ),
      },
      {
        path: 'customers/new',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/customers/customer-form.component').then(
            (m) => m.CustomerFormComponent,
          ),
      },
      {
        path: 'customers/:id',
        loadComponent: () =>
          import('./features/customers/customer-detail.component').then(
            (m) => m.CustomerDetailComponent,
          ),
      },
      {
        path: 'customers/:id/edit',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/customers/customer-form.component').then(
            (m) => m.CustomerFormComponent,
          ),
      },
      // Properties
      {
        path: 'properties',
        loadComponent: () =>
          import('./features/properties/properties-list.component').then(
            (m) => m.PropertiesListComponent,
          ),
      },
      {
        path: 'properties/new',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/properties/property-form.component').then(
            (m) => m.PropertyFormComponent,
          ),
      },
      {
        path: 'properties/:id',
        loadComponent: () =>
          import('./features/properties/property-detail.component').then(
            (m) => m.PropertyDetailComponent,
          ),
      },
      {
        path: 'properties/:id/edit',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/properties/property-form.component').then(
            (m) => m.PropertyFormComponent,
          ),
      },
      // Owner Agreements
      {
        path: 'owner-agreements',
        loadComponent: () =>
          import('./features/owner-agreements/owner-agreements-list.component').then(
            (m) => m.OwnerAgreementsListComponent,
          ),
      },
      {
        path: 'owner-agreements/new',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/owner-agreements/owner-agreement-form.component').then(
            (m) => m.OwnerAgreementFormComponent,
          ),
      },
      {
        path: 'owner-agreements/:id',
        loadComponent: () =>
          import('./features/owner-agreements/owner-agreement-detail.component').then(
            (m) => m.OwnerAgreementDetailComponent,
          ),
      },
      {
        path: 'owner-agreements/:id/edit',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/owner-agreements/owner-agreement-form.component').then(
            (m) => m.OwnerAgreementFormComponent,
          ),
      },
      // Tenant Agreements
      {
        path: 'tenant-agreements',
        loadComponent: () =>
          import('./features/tenant-agreements/tenant-agreements-list.component').then(
            (m) => m.TenantAgreementsListComponent,
          ),
      },
      {
        path: 'tenant-agreements/new',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/tenant-agreements/tenant-agreement-form.component').then(
            (m) => m.TenantAgreementFormComponent,
          ),
      },
      {
        path: 'tenant-agreements/:id',
        loadComponent: () =>
          import('./features/tenant-agreements/tenant-agreement-detail.component').then(
            (m) => m.TenantAgreementDetailComponent,
          ),
      },
      {
        path: 'tenant-agreements/:id/edit',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/tenant-agreements/tenant-agreement-form.component').then(
            (m) => m.TenantAgreementFormComponent,
          ),
      },
      // Accounts
      {
        path: 'accounts/dashboard',
        canActivate: [accountsViewGuard],
        loadComponent: () =>
          import('./features/accounts/accounts-dashboard.component').then(
            (m) => m.AccountsDashboardComponent,
          ),
      },
      {
        path: 'accounts/inward',
        data: { direction: 'inward' },
        canActivate: [accountsViewGuard],
        loadComponent: () =>
          import('./features/accounts/account-transactions-list.component').then(
            (m) => m.AccountTransactionsListComponent,
          ),
      },
      {
        path: 'accounts/outward',
        data: { direction: 'outward' },
        canActivate: [accountsViewGuard],
        loadComponent: () =>
          import('./features/accounts/account-transactions-list.component').then(
            (m) => m.AccountTransactionsListComponent,
          ),
      },
      {
        path: 'accounts/petty-cash',
        canActivate: [accountsViewGuard],
        loadComponent: () =>
          import('./features/accounts/petty-cash.component').then((m) => m.PettyCashComponent),
      },
      {
        path: 'accounts/reports',
        canActivate: [accountsViewGuard],
        loadComponent: () =>
          import('./features/accounts/accounts-reports.component').then(
            (m) => m.AccountsReportsComponent,
          ),
      },
      {
        path: 'reports/intelligent',
        canActivate: [accountsViewGuard],
        loadComponent: () =>
          import('./features/reports/intelligent-report.component').then(
            (m) => m.IntelligentReportComponent,
          ),
      },
      {
        path: 'reports/:type',
        loadComponent: () =>
          import('./features/reports/reports.component').then((m) => m.ReportsComponent),
      },
      {
        path: 'administration/audit',
        canActivate: [auditViewGuard],
        loadComponent: () =>
          import('./features/administration/audit/audit-list.component').then(
            (m) => m.AuditListComponent,
          ),
      },
      {
        path: 'maintenance/work-orders/new',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/maintenance/work-order-form.component').then(
            (m) => m.WorkOrderFormComponent,
          ),
      },
      {
        path: 'maintenance/work-orders/:id',
        loadComponent: () =>
          import('./features/maintenance/work-order-detail.component').then(
            (m) => m.WorkOrderDetailComponent,
          ),
      },
      {
        path: 'maintenance/work-orders',
        data: { section: 'work-orders', title: 'Work Orders' },
        loadComponent: () =>
          import('./features/maintenance/maintenance.component').then(
            (m) => m.MaintenanceComponent,
          ),
      },
      {
        path: 'maintenance/vendors',
        data: { section: 'vendors', title: 'Vendors' },
        loadComponent: () =>
          import('./features/maintenance/maintenance.component').then(
            (m) => m.MaintenanceComponent,
          ),
      },
      {
        path: 'maintenance/inventory',
        data: { section: 'inventory', title: 'Inventory' },
        loadComponent: () =>
          import('./features/maintenance/maintenance.component').then(
            (m) => m.MaintenanceComponent,
          ),
      },
      {
        path: 'billing/quotations/new',
        data: { type: 'quotations' },
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/billing/billing-form.component').then((m) => m.BillingFormComponent),
      },
      {
        path: 'billing/quotations/:id/edit',
        data: { type: 'quotations' },
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/billing/billing-form.component').then((m) => m.BillingFormComponent),
      },
      {
        path: 'billing/quotations/:id',
        data: { type: 'quotations' },
        loadComponent: () =>
          import('./features/billing/billing-detail.component').then(
            (m) => m.BillingDetailComponent,
          ),
      },
      {
        path: 'billing/quotations',
        data: { type: 'quotations' },
        loadComponent: () =>
          import('./features/billing/billing.component').then((m) => m.BillingComponent),
      },
      {
        path: 'billing/invoices/new',
        data: { type: 'invoices' },
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/billing/billing-form.component').then((m) => m.BillingFormComponent),
      },
      {
        path: 'billing/invoices/:id/edit',
        data: { type: 'invoices' },
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/billing/billing-form.component').then((m) => m.BillingFormComponent),
      },
      {
        path: 'billing/invoices/:id',
        data: { type: 'invoices' },
        loadComponent: () =>
          import('./features/billing/billing-detail.component').then(
            (m) => m.BillingDetailComponent,
          ),
      },
      {
        path: 'billing/invoices',
        data: { type: 'invoices' },
        loadComponent: () =>
          import('./features/billing/billing.component').then((m) => m.BillingComponent),
      },
      // Administration (Super Admin Only)
      {
        path: 'administration/branches',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./features/administration/branches/branches-list.component').then(
            (m) => m.BranchesListComponent,
          ),
      },
      {
        path: 'administration/users',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./features/administration/users/users-list.component').then(
            (m) => m.UsersListComponent,
          ),
      },
      {
        path: 'administration/roles',
        canActivate: [superAdminGuard],
        loadComponent: () =>
          import('./features/administration/roles/roles-list.component').then(
            (m) => m.RolesListComponent,
          ),
      },
      {
        path: 'privacy-terms',
        loadComponent: () =>
          import('./features/legal/privacy-terms.component').then((m) => m.PrivacyTermsComponent),
      },
    ],
  },
  {
    path: '',
    redirectTo: '/app/dashboard',
    pathMatch: 'full',
  },
  {
    path: '**',
    redirectTo: '/app/dashboard',
  },
];
