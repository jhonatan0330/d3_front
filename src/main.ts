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
    'main', 'sign-in', 'sessions', 'list', 'tasks', 'massive', 'account', 'archive',
    'persons', 'tenants', 'config', 'assets', 'static', 'api', 'document', 'reporte',
    'error', 'multitenancy', 'intercambio'
]);

const STARTUP_REQUEST_TIMEOUT_MS = 7000;

async function withStartupTimeout<T>(
    label: string,
    request: (signal: AbortSignal) => Promise<T>
): Promise<T> {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), STARTUP_REQUEST_TIMEOUT_MS);

    try {
        return await request(controller.signal);
    } catch (error) {
        if (controller.signal.aborted) {
            throw new Error(`${label} excedió el tiempo de espera.`);
        }
        throw error;
    } finally {
        window.clearTimeout(timeoutId);
    }
}

async function ensureBaseUrl(localStore: LocalStoreService): Promise<string> {
    const configured = localStore.getUrlConf();
    if (configured) {
        return configured;
    }
    try {
        const data = await withStartupTimeout('La configuración del servidor', async signal => {
            const response = await fetch('/assets/conf.xml', { signal });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            return response.text();
        });
        if (data && data !== 'SW42') {
            const baseUrl = data.endsWith('/') ? data.slice(0, -1) : data;
            localStore.setUrlConf(baseUrl);
            return baseUrl;
        }
    } catch (error) {
        console.warn('No se pudo cargar la configuración del servidor; se usará el origen actual.', error);
    }

    localStore.setUrlConf(location.origin);
    return location.origin;
}

async function loadTenants(base: string, localStore: LocalStoreService): Promise<boolean> {
    return loadTenantsFrom(localStore, `${base}/multi-tenancy`);
}

async function loadTenantsAlcance(base: string, localStore: LocalStoreService, alcance: string): Promise<boolean> {
    return loadTenantsFrom(localStore, `${base}/multi-tenancy?alcance=${encodeURIComponent(alcance)}`);
}

async function loadTenantsFrom(localStore: LocalStoreService, url: string): Promise<boolean> {
    const tenantsLocal: TenantRuntime[] = localStore.getTenants();
    try {
        const list: unknown = await withStartupTimeout('La carga de tenants', async signal => {
            const response = await fetch(url, { signal });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            return response.json();
        });
        if (!Array.isArray(list)) {
            throw new Error('El servidor devolvió una lista de tenants inválida.');
        }

        const currentTenant = TenantRuntime.getCurrent();
        const tenantsByKey = new Map<string, TenantRuntime>(
            tenantsLocal
                .filter(tenant => !!tenant?.key)
                .map(tenant => [tenant.key, { ...tenant }])
        );
        for (const tenant of list) {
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
        if (currentTenant) {
            TenantRuntime.setCurrent(TenantRuntime.findByKey(currentTenant.key) ?? currentTenant);
        }
        localStore.setTenants(tenants);
        return true;
    } catch (error) {
        console.warn('No se pudieron cargar los tenants.', error);
        return false;
    }
}

function prefixFromResolvedPath(path: string, rest: string): string {
    const normalizedPath = path.replace(/\/+$/, '') || '/';
    const normalizedRest = rest
        ? (rest.startsWith('/') ? rest : `/${rest}`).replace(/\/+$/, '')
        : '';

    if (!normalizedRest) {
        return normalizedPath === '/' ? '' : normalizedPath;
    }
    return normalizedPath.endsWith(normalizedRest)
        ? normalizedPath.slice(0, -normalizedRest.length)
        : '';
}

async function resolveInitialTenant(base, localStore: LocalStoreService): Promise<TenantResolveResult | null> {
    const path = window.location.pathname;
    const first = path.split('/').find(Boolean) || '';
    TenantRuntime.setTenants(localStore.getTenants());

    if (!first || RESERVED_FIRST_SEGMENTS.has(first.toLowerCase())) {
        await loadTenants(base, localStore);
        TenantRuntime.setCurrent(null);
        return null;
    }

    const cachedResolution = resolveTenantSlug(TenantRuntime.getTenants(), path);
    if (cachedResolution) {
        const current = TenantRuntime.findByKey(cachedResolution.tenantId);
        if (current) {
            TenantRuntime.setCurrent(current);
            void loadTenantsAlcance(base, localStore, cachedResolution.tenantId);
            return cachedResolution;
        }
    }

    let backend: TenantResolveResult | null = null;
    let resolverFailed = false;
    try {
        backend = await withStartupTimeout(
            'La resolución del tenant',
            signal => resolveTenantFromUrl(base, path + window.location.search, signal)
        );
    } catch (error) {
        resolverFailed = true;
        console.warn('No se pudo resolver el tenant desde el servidor.', error);
    }

    if (backend?.tenantId) {
        await loadTenantsAlcance(base, localStore, backend.tenantId);
        const current = TenantRuntime.findByKey(backend.tenantId)
            ?? { key: backend.tenantId, name: backend.tenantId, imagen: undefined, token: null };
        TenantRuntime.setCurrent(current);
        const idPrefix = prefixForTenantId(backend.tenantId);
        const hasIdPrefix = !!idPrefix
            && (path === idPrefix || path.startsWith(idPrefix + '/'));
        const resolvedPrefix = prefixFromResolvedPath(path, backend.rest ?? '');
        return {
            tenantId: backend.tenantId,
            rest: backend.rest ?? '',
            prefix: hasIdPrefix ? idPrefix : resolvedPrefix || prefixForTenant(current)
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
    if (resolverFailed) {
        throw new Error('No fue posible identificar este tenant. Comprueba tu conexión e inténtalo de nuevo.');
    }
    TenantRuntime.setCurrent(null);
    return null;
}

function hideStartupStatus(): void {
    document.getElementById('app-startup')?.remove();
}

function showStartupError(): void {
    const status = document.getElementById('app-startup-message');
    const retry = document.getElementById('app-startup-retry');
    if (status) {
        status.textContent = 'No pudimos iniciar este espacio. Revisa tu conexión e inténtalo de nuevo.';
    }
    if (retry instanceof HTMLButtonElement) {
        retry.hidden = false;
        retry.addEventListener('click', () => location.reload(), { once: true });
    }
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
            provideServiceWorker('ngsw-worker.js', {
                enabled: !isDevMode(),
                updateViaCache: 'none'
            })
        ]
    });
    hideStartupStatus();
}

bootstrap().catch(err => {
    console.error('No se pudo iniciar la aplicación.', err);
    showStartupError();
});
