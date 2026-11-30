import { enableProdMode, provideZonelessChangeDetection, ErrorHandler, importProvidersFrom, provideAppInitializer, inject, isDevMode } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { MatIconRegistry } from '@angular/material/icon';
import { environment } from 'environments/environment';
import { ErrorHandlerService } from './app/shared/error-handler.service';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { tokenInterceptor } from './app/shared/token.interceptor';
import { httpErrorInterceptor } from './app/shared/error.interceptor';
import { MAT_DATE_LOCALE, MatNativeDateModule } from '@angular/material/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { CommonModule } from '@angular/common';
import { BrowserModule, bootstrapApplication } from '@angular/platform-browser';
import { provideServiceWorker } from '@angular/service-worker';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { RouterModule, ExtraOptions, UrlSerializer } from '@angular/router';
import { appRoutes } from 'app/app.routing';
import { FuseConfigModule } from 'app/layout/core/config/fuse-config.module';
import { appConfig } from 'app/layout/core/config/app.config';
import { isDefaultTenant, prefixForTenant, prefixForTenantId, resolveTenantFromUrl, resolveTenantSlug, TenantResolveResult } from 'app/multitenancy/business/tenant-url.strategy';
import { applyTenantManifest } from 'app/multitenancy/business/pwa-manifest';
import { TenantUrlService } from 'app/multitenancy/business/tenant-url.service';
import { TenantUrlSerializer } from 'app/multitenancy/business/tenant-url.serializer';
import { TenantRuntime } from 'app/multitenancy/business/tenant-runtime';
import { LocalStoreService } from 'app/shared/local-store.service';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { AppComponent } from './app/app.component';
import { OVERLAY_DEFAULT_CONFIG } from '@angular/cdk/overlay';

function registerIcons(): void {
    const registry = inject(MatIconRegistry);
    const sanitizer = inject(DomSanitizer);
    registry.addSvgIconSetInNamespace('heroicons_outline', sanitizer.bypassSecurityTrustResourceUrl('assets/icons/heroicons-outline.svg'));
}

const routerConfig: ExtraOptions = {
    scrollPositionRestoration: 'enabled',
    useHash: false,
    anchorScrolling: 'enabled',
    onSameUrlNavigation: 'reload'
};

if (environment.production) {
    enableProdMode();
}

const RESERVED_FIRST_SEGMENTS = new Set([
    'main', 'sign-in', 'sessions', 'list', 'tasks', 'massive', 'account',
    'persons', 'tenants', 'config', 'assets', 'static', 'api', 'document', 'reporte',
    'error', 'multitenancy'
]);

async function ensureBaseUrl(localStore: LocalStoreService): Promise<string> {
    const configured = localStore.getUrlConf();
    if (configured) {
        return configured;
    }
    try {
        const response = await fetch('/assets/conf.xml');
        const data = await response.text();
        if (response.ok && data && data !== 'SW42') {
            const baseUrl = data.endsWith('/') ? data.slice(0, -1) : data;
            localStore.setUrlConf(baseUrl);
            return baseUrl;
        }
    } catch {
    }

    localStore.setUrlConf(location.origin);
    return location.origin;
}

async function loadTenants(base: string, localStore: LocalStoreService): Promise<void> {
    await loadTenantsFrom(localStore, `${base}/multi-tenancy`);
}

async function loadTenantsAlcance(base: string, localStore: LocalStoreService, alcance: string): Promise<boolean> {
    return loadTenantsFrom(localStore, `${base}/multi-tenancy?alcance=${encodeURIComponent(alcance)}`);
}

async function loadTenantsFrom(localStore: LocalStoreService, url: string): Promise<boolean> {
    const tenantsLocal: TenantRuntime[] = localStore.getTenants();
    try {
        const response = await fetch(url);
        if (response.ok) {
            const list = await response.json();
            const tenantsByKey = new Map<string, TenantRuntime>(
                tenantsLocal
                    .filter(tenant => !!tenant?.key)
                    .map(tenant => [tenant.key, { ...tenant }])
            );
            for (const tenant of Array.isArray(list) ? list : []) {
                if (!tenant?.key) {
                    continue;
                }
                tenantsByKey.set(tenant.key, {
                    ...tenant,
                    token: tenantsLocal.find(localTenant => localTenant?.key === tenant.key)?.token ?? null
                });
            }
            const tenants = [...tenantsByKey.values()];
            TenantRuntime.setTenants(tenants);
            localStore.setTenants(tenants);
            return true;
        } else {
            throw new Error('HTTP ' + response.status);
        }
    } catch {
        return false;
    }
}

async function resolveInitialTenant(base, localStore: LocalStoreService): Promise<TenantResolveResult | null> {
    const path = window.location.pathname;
    const first = path.split('/').find(Boolean) || '';
    if (!first || RESERVED_FIRST_SEGMENTS.has(first.toLowerCase())) {
        await loadTenants(base, localStore);
        TenantRuntime.setCurrent(null);
        return null;
    }
    const backend = await resolveTenantFromUrl(base, path + window.location.search);
    if (backend?.tenantId) {
        const scoped = await loadTenantsAlcance(base, localStore, backend.tenantId);
        if (!scoped) {
            await loadTenants(base, localStore);
        }
        const current = TenantRuntime.findByKey(backend.tenantId)
            ?? { key: backend.tenantId, name: backend.tenantId, imagen: undefined, token: null };
        TenantRuntime.setCurrent(current);
        const idPrefix = prefixForTenantId(backend.tenantId);
        const hasIdPrefix = !!idPrefix
            && (path === idPrefix || path.startsWith(idPrefix + '/'));
        return {
            tenantId: backend.tenantId,
            rest: backend.rest ?? '',
            prefix: hasIdPrefix ? idPrefix : prefixForTenant(current)
        };
    }
    await loadTenants(base, localStore);
    const local = resolveTenantSlug(TenantRuntime.getTenants(), path);
    if (local) {
        const current = TenantRuntime.findByKey(local.tenantId)
            ?? { key: local.tenantId, name: local.tenantId, imagen: undefined, token: null };
        TenantRuntime.setCurrent(current);
        return local;
    }
    TenantRuntime.setCurrent(null);
    return null;
}

async function bootstrap(): Promise<void> {
    const tenantUrl = new TenantUrlService();
    const localStore = new LocalStoreService();
    const base = await ensureBaseUrl(localStore);
    const tenantResolution = await resolveInitialTenant(base, localStore);
    const prefix = tenantResolution?.prefix ?? tenantResolution?.tenantId ?? '';

    tenantUrl.setPrefix(prefix);

    const manifestCurrent = TenantRuntime.getCurrent();
    const manifestTenant = tenantResolution?.tenantId
        ?? (isDefaultTenant(manifestCurrent) ? 'default' : manifestCurrent?.key ?? 'default');
    applyTenantManifest(base, manifestTenant);

    await bootstrapApplication(AppComponent, {
        providers: [
            provideZonelessChangeDetection(),
            provideAppInitializer(registerIcons),
            importProvidersFrom(CommonModule, BrowserModule, BrowserAnimationsModule, RouterModule.forRoot(appRoutes, routerConfig),
                FuseConfigModule.forRoot(appConfig),
                ReactiveFormsModule, FormsModule, DragDropModule, MatDatepickerModule, MatNativeDateModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule),
            provideHttpClient(withInterceptors([tokenInterceptor, httpErrorInterceptor])),
            { provide: ErrorHandler, useClass: ErrorHandlerService },
            { provide: TenantUrlService, useValue: tenantUrl },
            {
                provide: UrlSerializer,
                useFactory: (service: TenantUrlService) => new TenantUrlSerializer(service),
                deps: [TenantUrlService]
            },
            {
                provide: OVERLAY_DEFAULT_CONFIG,
                useValue: {
                    usePopover: false
                }
            },
            { provide: MAT_DATE_LOCALE, useValue: 'en-ZA' },
            {
                provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
                useValue: {
                    appearance: 'outline'
                }
            },
            provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode() })
        ]
    })
        .catch(err => console.error(err));
}

bootstrap().catch(err => console.error(err));
