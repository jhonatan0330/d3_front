import { Component, OnInit, ViewContainerRef, Type, AfterViewInit, HostListener, ChangeDetectionStrategy, inject, viewChild, Injector, effect, runInInjectionContext, computed, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
    MatDialog,
    MatDialogRef,
    MAT_DIALOG_DATA,
} from '@angular/material/dialog';
import {
    DetallePedidoVentaDTO,
    DocumentMessage,
    DocumentoPlantillaCaracteristicaDTO,
    DocumentoPlantillaDTO,
    PedidoVentaAjusteDTO,
    PedidoVentaCaracteristicaDTO,
    PedidoVentaDineroDTO,
    PedidoVentaDTO,
    PedidoVentaFilterDTO,
    ProcesoEstadoDTO,
    ProcesoTransicionDTO,
    ReporteBaseDTO,
} from 'app/document/document.types';
import {
    DocumentoPlantillaCaracteristicaEnum,
    StatesEnum,
} from 'app/document/form/form.enum';
import { DocumentApi } from 'app/document/document.api';
import { TemplateService } from 'app/document/service/template.service';
import { IDynamicControl } from './controls/base/base.component';
import { PlantillaHelper } from 'app/shared/plantilla-helper';
import { TransferFormComponent } from 'app/notification/components/transfer-form/transfer-form.component';
import { TrazabilityComponent } from 'app/document/trazability/trazability.component';
import { BpmDiagramComponent } from 'app/configuration/components/bpm-diagram/bpm-diagram.component';
import { ContactsDetailsComponent } from 'app/users/components/detail_persons/detail-person.component';
import { documentFormDialogConfig } from './document-form.dialog';
import { closeOpenDialog } from 'app/shared/dialogs/dialog.utils';
import { FormControl, FormGroup, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { getComponent } from 'app/document/form/form-helper';
import { PropiedadDTO } from 'app/shared/shared.domain';
import { ActivatedRoute, Router } from '@angular/router';
import { LoginService } from 'app/authentication/login.service';
import { CdkDrag, CdkDragHandle } from '@angular/cdk/drag-drop';
import { MatIcon } from '@angular/material/icon';
import { MatFormField } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatAutocompleteTrigger, MatAutocomplete, MatOption } from '@angular/material/autocomplete';
import { MatTooltip } from '@angular/material/tooltip';
import { SlicePipe, TitleCasePipe, CurrencyPipe, DatePipe } from '@angular/common';
import { DropdownComponent } from 'app/shared/components/dropdown/dropdown/dropdown.component';
import { DropdownItemComponent } from 'app/shared/components/dropdown/dropdown-item/dropdown-item.component';
import { CopierService } from 'app/shared/copier.service';
import { FormReportService } from 'app/report/business/form-report.service';
import { FormTransitionService } from 'app/document/form/form-transition.service';
import { RelationsComponent, RelationsDialogData } from 'app/document/form/relations/relations.component';
import { TenantUrlService } from 'app/multitenancy/business/tenant-url.service';
import { ImageFormatPipe } from 'app/shared/local-image';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { UsersApi } from 'app/users/users.api';
import { RecentDocumentsService } from 'app/layout/recent-documents.service';

const MASSIVE_LOAD_DIALOG_ID = 'massive-load-dialog';
let massiveLoadDialogOpening = false;

@Component({
    selector: 'app-form',
    templateUrl: './form.component.html',
    host: { class: 'flex h-full min-h-0 w-full flex-col' },
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [CdkDrag,CdkDragHandle,MatIcon,FormsModule,ReactiveFormsModule,MatFormField,MatInput,MatAutocompleteTrigger,MatAutocomplete,MatOption,MatTooltip,SlicePipe,TitleCasePipe,CurrencyPipe,DatePipe,ImageFormatPipe,DropdownComponent,DropdownItemComponent]
})
export class FormComponent implements OnInit, AfterViewInit {
    private static readonly handledEscapeEvents = new WeakSet<KeyboardEvent>();

    data = inject(MAT_DIALOG_DATA, { optional: true });
    dialogRef = inject<MatDialogRef<FormComponent> | null>(MatDialogRef, { optional: true });
    private readonly route = inject(ActivatedRoute);
    readonly isPage = !this.dialogRef;
    private readonly dialog = inject(MatDialog);
    private templateService = inject(TemplateService);
    private api = inject(DocumentApi);
    _jwt = inject(LoginService);
    private _router = inject(Router);
    private _injector = inject(Injector);
    private _destroyRef = inject(DestroyRef);
    private copier = inject(CopierService);
    private reportService = inject(FormReportService);
    private transitionService = inject(FormTransitionService);
    private tenantUrlService = inject(TenantUrlService);
    private notificationCenter = inject(NotificationCenterService);
    private recentDocuments = inject(RecentDocumentsService);

    readonly userApi = inject(UsersApi);

    // Variables para el control de los campos
    readonly myForm = viewChild('dynamycFormElement', { read: ViewContainerRef });
    formIsModified = signal(false);
    dynamicControls: IDynamicControl[] = [];

    // flags
    submitted = signal(false);
    modificable = signal(false);
    instruccionCrear = signal<string | undefined>(undefined);
    fullScreen = signal(false);

    pedidoBase?: PedidoVentaDTO; // Lo uso para guardar lo que recibi para crear el formulario
    plantilla = signal<DocumentoPlantillaDTO | undefined>(undefined); // Contiene la estructura del formulario
    pedido = signal<PedidoVentaDTO | undefined>(undefined); // Contiene la data del formulario

    // Color del header: computed signals para evitar NG0100 al cargar pedido de forma asincrona
    private readonly _pedidoColor = signal<PedidoVentaDTO | undefined>(undefined);
    readonly colorFont = computed(() => {
        const pedido = this._pedidoColor();
        return pedido ? this.templateService.getColorFont(pedido.estadoExpediente) : '#000000';
    });
    readonly color = computed(() => {
        const pedido = this._pedidoColor();
        return pedido ? this.templateService.getColor(pedido.estadoExpediente) : 'transparent';
    });

    private setPedido(pedido: PedidoVentaDTO): PedidoVentaDTO {
        this.pedido.set(pedido);
        this._pedidoColor.set(pedido);
        return pedido;
    }

    esRol = signal(false);

    // Variables de comportamiento
    identificadorInicial?: string; // La use para llenar el campo inicial
    close2Save = false;
    closeAfterSave = false;
    // Para pasajes
    saveInField = false;
    openQuickTransitionAfterSave?: string;

    // ACTIONS

    auxPlantillaProxima?: string; // LAs transiciones aveces no tienen cargados los campos y se encesitan
    documentToTransition?: PedidoVentaDTO;
    transiciones = signal<ProcesoTransicionDTO[]>([]); // Lista de botones
    uidOpenToNotDuplicate?: string;

    // REPORTS
    reportes = signal<ReporteBaseDTO[]>([]);

    // MESSAGES
    messages = signal<DocumentMessage[] | null>(null);


    canMassive = signal(false);
    canTransfer = signal(false);
    canDuplicate = signal(false);
    hasVoucher = signal(false);


    // Cambiar estado
    canChangeState = signal(false);
    isChangeState = signal(false);
    canRelations = signal(false);
    changeStateIsLoading = signal(false);
    changeStateForm = new FormGroup({
        estadoFinal: new FormControl<any>('', { validators: Validators.required }),
        motivo: new FormControl('', { validators: Validators.required }),
    });
    isLoading = signal(false);

    private CAMPO_POSIBLE_MENOR_PRIORIDAD = '__*__';

    styleSizePop = '';

    selectedDocumentCount(): number {
        return this.dynamicControls.reduce(
            (total, control) => total + (control.data?.expedientes?.length ?? 0),
            0
        );
    }

    ngOnInit(): void {
        const formData = this.data ?? {
            data: this.getDocumentFromRoute(),
            close2Save: false,
            identificador: null,
            saveInField: false,
            openQuickTransitionAfterSave: this.route.snapshot.paramMap.get('nextTemplate'),
        };

        // Validaciones para evitar null
        if (this.pedidoBase && this.pedidoBase === formData.data) {
            return;
        }
        
        if (this._jwt.isSameToken()) {
            location.reload();
            this.closeForm(false);
            return;
        }

        this.pedidoBase = formData.data;
        this.identificadorInicial = formData.identificador;
        this.saveInField = formData.saveInField;
        this.openQuickTransitionAfterSave = formData.openQuickTransitionAfterSave;
        this.closeAfterSave = formData.closeAfterSave ?? false;
        //this
        if (formData.close2Save) {
            this.close2Save = formData.close2Save;
        }
        if (!this.pedidoBase) {
            return;
        }
        // Cargo la plantilla al formulario para comenzar
        this.plantilla.set(this.cargarPlantilla(this.pedidoBase.plantilla));
        // Si la plantilla se consulta por primera vez se va asincrona asi que finaliza este metodo
        if (!this.plantilla()) {
            return;
        }
        // Si la plantilla no se carga asincronamente
        if (this.pedidoBase.llaveTabla) {
            // Camino Update
            this.consultarDocumento(this.pedidoBase.llaveTabla);
        } else {

            if (!PlantillaHelper.isEmpty(this.plantilla()!.propiedades, PlantillaHelper.FUNCION_SQL_NEW_ANTES)) {
                this.validacionPrevia();
            } else {
                this.pedido.set(this.setPedido(this.copiarPedidoBase(this.pedidoBase, false)));
            }
        }
    }

    private getDocumentFromRoute(): PedidoVentaDTO {
        const template = this.route.snapshot.paramMap.get('template') ?? '';
        const routeDocument = history.state?.formData as PedidoVentaDTO | undefined;
        if (routeDocument?.plantilla === template) {
            return routeDocument;
        }

        const pedido = new PedidoVentaDTO();
        pedido.plantilla = template;
        const documentId = this.route.snapshot.paramMap.get('id');
        if (documentId) {
            pedido.llaveTabla = documentId;
        }
        return pedido;
    }

    closeForm(result?: unknown): void {
        if (this.dialogRef) {
            this.dialogRef.close(result);
            return;
        }

        const returnUrl = history.state?.returnUrl;
        const destination = typeof returnUrl === 'string' && returnUrl.startsWith('/') && !returnUrl.startsWith('//')
            ? returnUrl
            : '/main';
        void this._router.navigateByUrl(destination);
    }

    ngAfterViewInit(): void {
        setTimeout(() => {
            this.showForm();
        });
        this.uidOpenToNotDuplicate = Date.now().toString();
    }

    submit() {
        if (this.submitted()) {
            return;
        }
        if (!this.modificable()) {
            return;
        }
        this.submitted.set(true);
        // La variable modificado me indica si el usuario hizo cambios a los datos
        for (let i = 0; i < this.dynamicControls.length; i++) {
            const element = this.dynamicControls[i];
            if (!element.send2Server()) {
                this.submitted.set(false);
                return;
            }
        }

        // esto me ahorra varios update de lo mismo
        let modificado = false;
        if (
            this.pedido()!.caracteristicas != null &&
            this.pedido()!.caracteristicas.length !== 0
        ) {
            for (let index = 0; index < this.pedido()!.caracteristicas.length; index++) {
                const element = this.pedido()!.caracteristicas[index];
                if (element.modificado) {
                    modificado = true;
                    break;
                }
            }
        }
        // this.plantillaTransicionSiguiente = item.plantilla;
        if (this.pedido()!.llaveTabla && !modificado) {
            alert('No se ha realizado ninguna modificacion');
            this.submitted.set(false);
            return;
        }
        this.pedidoBase!.messages = [];

        // Esto sirve para pasajes para un transbordo que guarda varios tipos documento que despues va a almacenar
        if (this.saveInField) {
            if (this.dialogRef) {
                this.closeForm({ data: this.pedido() });
            }
        } else {
            this.api
                .guardarDocumento(this.copiarPedidoBase(this.pedido()!, true), this.uidOpenToNotDuplicate!)
                .pipe(takeUntilDestroyed(this._destroyRef))
                .subscribe({
                    next: (dataResult: PedidoVentaDTO) => {
                        this.openManager(dataResult);
                    },
                    error: () => {
                        this.submitted.set(false);
                    },
                });
        }




    }

    openManager(value: PedidoVentaDTO) {
        if (value.llaveTabla && !value.messages?.length) {
            this.recentDocuments.record({
                llaveTabla: value.llaveTabla,
                nombre: value.nombre || this.plantilla()?.nombre || '',
                plantillaKey: this.plantilla()?.llaveTabla,
                plantillaNombre: this.plantilla()?.nombre,
                plantillaIcon: this.plantilla()?.imagen,
            });
        }
        const openNewFormCopyData: PropiedadDTO[] | null = this.closeAfterSave
            ? null
            : PlantillaHelper.buscarValorMultiple(this.plantilla()!.propiedades, PlantillaHelper.PERMISO_PLANTILLA_INICIO_RAPIDO);
        const successFullText = PlantillaHelper.buscarValor(this.plantilla()!.propiedades, PlantillaHelper.PLANTILLA_SUCCESS_INFORMATION);
        let pedidoVenta: PedidoVentaDTO | undefined;
        if ((!this.identificadorInicial && !this.close2Save && !successFullText) || openNewFormCopyData) {
            pedidoVenta = new PedidoVentaDTO();
            pedidoVenta.plantilla = value.plantilla;
            if (openNewFormCopyData) {
                for (let i = 0; i < openNewFormCopyData.length; i++) {
                    const iCopyData = openNewFormCopyData[i];
                for (let j = 0; j < this.pedido()!.caracteristicas.length; j++) {
                    const jField = this.pedido()!.caracteristicas[j];
                        if (jField.campo === iCopyData.valor) {
                            if (!pedidoVenta.caracteristicas) pedidoVenta.caracteristicas = [];
                            const uc: PedidoVentaCaracteristicaDTO = new PedidoVentaCaracteristicaDTO();
                            uc.valorOpcion = jField.valorOpcion;
                            uc.valorAuxiliar = jField.valorAuxiliar;
                            uc.valorFecha = jField.valorFecha;
                            uc.valorNumero = jField.valorNumero;
                            uc.valorText = jField.valorText;
                            uc.campo = jField.campo;
                            pedidoVenta.caracteristicas.push(uc);
                            break;
                        }
                    }
                }
            } else {
                pedidoVenta.llaveTabla = value.llaveTabla;
            }
            pedidoVenta.messages = value.messages;
            if (this.dialogRef) {
                this.dialog.open(FormComponent, documentFormDialogConfig(pedidoVenta));
            }
        } else {
            this.notificationCenter.fire({
                position: 'top-end',
                icon: 'success',
                title: value.nombre,
                showConfirmButton: false,
                timer: 1500
            });
        }
        this.pedido()!.llaveTabla = value.llaveTabla;
        for (let r = 0; r < this.reportes().length; r++) {
            const _report = this.reportes()[r];
            if (PlantillaHelper.buscarValor(_report.propiedades, PlantillaHelper.REP_AUTOPRINT)) {
                this.showReport(_report);
            }
        }
        this.submitted.set(false);

        
        if(!this.closeAfterSave && this.plantilla() && this.plantilla()!.estados && this.plantilla()!.estados.length > 0 ){
            for (let i = 0; i < this.plantilla()!.estados.length; i++) {
                if(this.plantilla()!.estados[i].llaveTabla === value.estadoExpediente && this.plantilla()!.estados[i].transiciones && this.plantilla()!.estados[i].transiciones.length > 0){
                    for (let j = 0; j < this.plantilla()!.estados[i].transiciones.length; j++) {
                        const _transition = this.plantilla()!.estados[i].transiciones[j];
                        if (!PlantillaHelper.isEmpty(_transition.propiedades, PlantillaHelper.TRANSICION_RAPIDA)) {
                            this.reloadScreen(_transition.plantilla);
                            //this.formIsModified = false;
                            //this.crearPlantilla(_transition.plantilla, value);
                            return;
                        }
                    }
                }
            }
        }

        if (this.dialogRef) {
            if (!openNewFormCopyData) {
                this.closeForm({ data: value });
            } else {
                this.closeForm();
            }
        } else if (value.llaveTabla) {
            void this._router.navigate(
                openNewFormCopyData
                    ? ['/document', value.plantilla, value.llaveTabla, 'copy']
                    : ['/document', value.plantilla, value.llaveTabla],
                {
                    replaceUrl: true,
                    state: {
                        returnUrl: history.state?.returnUrl,
                        formData: openNewFormCopyData ? pedidoVenta : undefined,
                    },
                }
            );
        } else {
            this.closeForm();
        }
    }

    // Consulta en el servidor el documento
    consultarDocumento(id: string) {
        const entity: PedidoVentaFilterDTO = new PedidoVentaFilterDTO();
        entity.llaveTabla = id;
        this.api.consultarDocumento(entity)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
            next: (_value: PedidoVentaDTO) => {
                this.pedido.set(this.setPedido(_value));
                this.pedido()!.messages = this.pedidoBase!.messages;
                this.messages.set(this.pedidoBase!.messages);
                this.showForm();
            },
            error: () => {
                this.closeForm();
            }
        });
    }

    validacionPrevia() {
        if (!this.plantilla() || !this.plantilla()!.llaveTabla) return;
        const entity: PedidoVentaFilterDTO = new PedidoVentaFilterDTO();
        entity.plantilla = this.plantilla()!.llaveTabla;
        this.api.validateBeforeNew(entity)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({
            next: (_value: PedidoVentaDTO) => {
                if (_value && _value.messages && _value.messages.length > 0) {
                    let mensajeToShow = '';
                    for (let i = 0; i < _value.messages.length; i++) {
                        const element = _value.messages[i];
                        mensajeToShow += element.message + '\n';
                    }
                    this.notificationCenter.fire('Validacion', mensajeToShow, 'info');
                    this.closeForm();
                } else {
                    this.pedido.set(this.setPedido(this.copiarPedidoBase(this.pedidoBase!, false)));
                    this.showForm();
                }
            },
            error: () => {
                this.closeForm();
            }
        });
    }

    // Consulto de las plantillas generales la plantilla
    cargarPlantilla(plantillaId: string): DocumentoPlantillaDTO {
        const dp: DocumentoPlantillaDTO = this.templateService.getTemplate(
            plantillaId
        )!;
        if (dp) {
            if (!this.pedidoBase!.llaveTabla && PlantillaHelper.isEmpty(dp.propiedades,
                PlantillaHelper.PERMISO_PLANTILLA_CREAR
            )) {
                this.notificationCenter.fire('Autorizacion', 'No tienes permisos para crear registros este tipo de documento. ' + dp.nombre, 'info');
                this.closeForm();
                return undefined!;
            }
            // Si la plantilla no tiene caracteristicas se debe consultar al servidor de forma completa
            if (!dp.caracteristicas) {
                this.isLoading.set(true);
                this.api
                    .obtenerCampos(plantillaId)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                        next: (plantilla: DocumentoPlantillaDTO) => {
                            this.isLoading.set(false);
                            this.cargarCamposPlantilla(plantilla);
                        },
                        error: () => {
                            this.isLoading.set(false);
                            this.closeForm();
                        }
                    });
                return undefined!;
            } else {
                return dp;
            }
        } else {
            this.notificationCenter.fire('Autorizacion', 'No tienes permisos para ver este documento.', 'info');
            this.closeForm();
            return undefined!;
        }
    }

    // Metodo que recibe la llamada asincrona de cargar los campos de una plantilla
    cargarCamposPlantilla(value: DocumentoPlantillaDTO) {
        // La idea es sincronizar la informacion de la plantilla
        // Falta hacer que se reemplace la plantilla en el array general       :(
        const dp: DocumentoPlantillaDTO = this.templateService.getTemplate(
            value.llaveTabla
        )!;
        if (dp) {
            dp.caracteristicas = value.caracteristicas;
            this.templateService.getTemplate(value.llaveTabla)!.caracteristicas =
                value.caracteristicas;
            // SettingsManager.getInstance().setSetting("DP_" + value.llaveTabla, dp);

            if (!this.plantilla()) {
                // asumo que esta en el form principal  y que es la primera vez que consulta
                this.plantilla.set(dp);
                //   El camino normal es que venga por este lado
                if (this.pedidoBase) {
                    if (this.pedidoBase.llaveTabla) {
                        this.consultarDocumento(this.pedidoBase.llaveTabla);
                    } else {
                    this.pedido.set(this.setPedido(this.copiarPedidoBase(this.pedidoBase!, false)));
                        this.showForm();
                    }
                }
            } else {
                if (this.auxPlantillaProxima) {
                    this.crearPlantilla(this.auxPlantillaProxima, this.documentToTransition!);
                    this.auxPlantillaProxima = undefined;
                    this.documentToTransition = undefined;
                }
                // asumo que es una transicion
            }
        } else {
            console.error('No se encuentra cargada la plantilla en memoria');
            return;
        }
    }

    // En el data del form viene un pedido, en este pedido existen varios atriburtos que queremos ver
    // en el nuevo formulario
    copiarPedidoBase(actual: PedidoVentaDTO, toSave: boolean): PedidoVentaDTO {
        const copyPedido: PedidoVentaDTO = new PedidoVentaDTO();
        if (toSave) {
            copyPedido.llaveTabla = actual.llaveTabla;
            copyPedido.estadoExpediente = actual.estadoExpediente;
        }
        copyPedido.plantilla = this.plantilla()!.llaveTabla;
        copyPedido.imagen = this.plantilla()!.imagen;
        copyPedido.caracteristicas = [];
        let coincidenciaCampo = false;
        if (this.plantilla()!.caracteristicas) {
            for (let i = 0; i < this.plantilla()!.caracteristicas.length; i++) {
                const element = this.plantilla()!.caracteristicas[i];
                const uc: PedidoVentaCaracteristicaDTO = new PedidoVentaCaracteristicaDTO();
                uc.campo = element.llaveTabla;
                if (!toSave) {
                    uc.campoDTO = element;
                }
                // uc.valorText = rolCaracteristicaDTO.valorDefecto;
                if (actual.caracteristicas && actual.caracteristicas.length !== 0) {
                    coincidenciaCampo = false;
                    for (let j = 0; j < actual.caracteristicas.length; j++) {
                        const campo = actual.caracteristicas[j];
                        if (campo.campoDTO == null) {
                            if (campo.campo && campo.campo === element.llaveTabla) {
                                coincidenciaCampo = true;
                            }
                        } else {
                            if (
                                campo.campoDTO.codigo &&
                                campo.campoDTO.codigo === element.codigo
                            ) {
                                coincidenciaCampo = true;
                            } else {
                                if (
                                    campo.campoDTO.llaveTabla &&
                                    campo.campoDTO.llaveTabla === element.llaveTabla
                                ) {
                                    coincidenciaCampo = true;
                                }
                            }
                        }
                        if (coincidenciaCampo) {
                            uc.valorOpcion = campo.valorOpcion;
                            uc.valorAuxiliar = campo.valorAuxiliar;
                            uc.valorFecha = campo.valorFecha;
                            uc.valorNumero = campo.valorNumero;
                            uc.valorText = campo.valorText;
                            if (!toSave) {
                                uc.principal = campo.principal;
                            } else {
                                uc.modificado = campo.modificado;
                                uc.llaveTabla = campo.llaveTabla;
                            }
                            uc.expedientes = campo.expedientes;
                            uc.productosExclusivos = campo.productosExclusivos;
                            if (campo.detalles) {
                                uc.detalles = [];
                                for (let m = 0; m < campo.detalles.length; m++) {
                                    const dpv = campo.detalles[m];
                                    const newDetalle: DetallePedidoVentaDTO = new DetallePedidoVentaDTO();
                                    newDetalle.cantidad = dpv.cantidad;
                                    newDetalle.cantidadTotal = dpv.cantidadTotal;
                                    newDetalle.nombre = dpv.nombre;
                                    newDetalle.producto = dpv.producto;
                                    newDetalle.valorMaximo = dpv.valorMaximo;
                                    newDetalle.valorMinimo = dpv.valorMinimo;
                                    newDetalle.valorSubtotal = dpv.valorSubtotal;
                                    newDetalle.valorTotal = dpv.valorTotal;
                                    newDetalle.valorUnitario = dpv.valorUnitario;

                                    newDetalle.cantidadPromocion = dpv.cantidadPromocion;
                                    newDetalle.cantidadPromocionBase = dpv.cantidadPromocionBase;

                                    newDetalle.detalleId = dpv.detalleId;
                                    newDetalle.plantilla = dpv.plantilla;
                                    newDetalle.plantillaDetalle = dpv.plantillaDetalle;

                                    newDetalle.documentoDetalle = new PedidoVentaDTO();
                                    newDetalle.documentoDetalle.estadoExpediente = dpv.documentoDetalle.estadoExpediente
                                    newDetalle.documentoDetalle.caracteristicas = [];
                                    for (let n = 0; n < dpv.documentoDetalle.caracteristicas.length; n++) {
                                        const campoInterno = dpv.documentoDetalle.caracteristicas[n];
                                        const cpInterno: PedidoVentaCaracteristicaDTO = new PedidoVentaCaracteristicaDTO();
                                        cpInterno.campo = campoInterno.campo;
                                        if (!toSave) { cpInterno.campoDTO = campoInterno.campoDTO; }
                                        cpInterno.valorOpcion = campoInterno.valorOpcion;
                                        cpInterno.valorAuxiliar = campoInterno.valorAuxiliar;
                                        cpInterno.valorFecha = campoInterno.valorFecha;
                                        cpInterno.valorNumero = campoInterno.valorNumero;
                                        cpInterno.valorText = campoInterno.valorText;
                                        cpInterno.modificado = campoInterno.modificado;
                                        cpInterno.principal = campoInterno.principal;
                                        newDetalle.documentoDetalle.caracteristicas.push(cpInterno);
                                    }

                                    if (!toSave) {
                                        newDetalle.llaveTabla = null as any;
                                        newDetalle.propiedades = dpv.propiedades;
                                        newDetalle.tarifas = dpv.tarifas;
                                    } else {
                                        newDetalle.llaveTabla = dpv.llaveTabla;
                                    }
                                    uc.detalles.push(newDetalle);
                                }
                            }
                            break;
                        }
                    }
                }
                copyPedido.caracteristicas.push(uc);
            }
        }
        // if(plantilla.costo!=null)
        if (actual.dinero) {
            copyPedido.dinero = new PedidoVentaDineroDTO();
            copyPedido.dinero.valorTotal = actual.dinero.valorTotal;
            copyPedido.dinero.saldo = actual.dinero.saldo;
        }
        return copyPedido;
    }

    // Funcion que se llama para llenar el formulario, con los campos
    showForm() {

        if (
            !this.plantilla() ||
            !this.plantilla()!.caracteristicas ||
            !this.pedido() ||
            this.dynamicControls.length !== 0
        ) {
            return;
        }
        if (!this.pedido()!.llaveTabla) {
            if (
                !PlantillaHelper.isEmpty(
                    this.plantilla()!.propiedades,
                    PlantillaHelper.PERMISO_PLANTILLA_CREAR
                ) &&
                PlantillaHelper.isEmpty(
                    this.plantilla()!.propiedades,
                    PlantillaHelper.PLANTILLA_OCULTAR_GUARDAR
                )
            ) {
                this.modificable.set(true);
                this.formIsModified.set(true);
            }
        } else {
            this.modificable.set( !PlantillaHelper.isEmpty(
                this.plantilla()!.propiedades,
                PlantillaHelper.PERMISO_PLANTILLA_MODIFICAR
            ));
            if (this.modificable() && this.pedido()!.estadoExpediente) {
                if (this.plantilla()!.estados && this.plantilla()!.estados.length !== 0) {
                    for (let i = 0; i < this.plantilla()!.estados.length; i++) {
                        const estadoModificable = this.plantilla()!.estados[i];
                        if (estadoModificable.llaveTabla === this.pedido()!.estadoExpediente) {
                            this.modificable.set( !PlantillaHelper.isEmpty(
                                estadoModificable.propiedades,
                                PlantillaHelper.MODIFICABLE
                            ));
                            break;
                        }
                    }
                }
            }
        }
        this.instruccionCrear.set(PlantillaHelper.buscarValor(this.plantilla()!.propiedades, PlantillaHelper.PLANTILLA_INSTRUCCION_CREAR));
        if (this.instruccionCrear()) { this.toogleScreen(); }
        this.showFields();
        this.resolvePropiertiesForm();
        this.getReports();
        if(this.openQuickTransitionAfterSave){
            this.crearPlantilla(this.openQuickTransitionAfterSave, this.pedido()!);
        }
    }



    // Agrega los campos al formulario
    showFields() {
        // En algunos formularios se envia el identificador
        // Form cliente el id
        if (this.identificadorInicial && !this.pedido()!.llaveTabla) {
            const consecutivoEscrito = PlantillaHelper.buscarPropiedad(
                this.plantilla()!.propiedades,
                PlantillaHelper.FORM_CONSECUTIVO
            );
            if (consecutivoEscrito) {
                for (let j = 0; j < this.pedido()!.caracteristicas.length; j++) {
                    const element = this.pedido()!.caracteristicas[j];
                    if (element.campo === consecutivoEscrito.valor) {
                        element.valorNumero = Number(this.identificadorInicial);
                        element.valorText = this.identificadorInicial;
                        break;
                    }
                }
            }
        }

        this.plantilla()!.caracteristicas.forEach((_campo) => {
            const componentDynamic: Type<any> = getComponent(_campo);
            const componentRef = this.myForm()!.createComponent<IDynamicControl>(
                componentDynamic
            );
            componentRef.instance.templateCode = this.plantilla()!.codigo;
            componentRef.instance.structure = _campo;
            componentRef.instance.parent = this.pedido()!;
            componentRef.instance.form = this;
            for (let index = 0; index < this.pedido()!.caracteristicas.length; index++) {
                const element = this.pedido()!.caracteristicas[index];
                if (element.campo === _campo.llaveTabla) {
                    componentRef.instance.data = element;
                    element.campoDTO = _campo;
                    componentRef.instance.formIsEnabled = this.modificable();
                    runInInjectionContext(this._injector, () => {
                        effect(() => {
                            if (componentRef.instance.formIsModified()) {
                                this.formIsModified.set(true);
                            }
                        });
                    });
                    break;
                }
            }
            this.dynamicControls.push(componentRef.instance);
        });
        // Colocar listener de Dependientes
        for (let j = 0; j < this.plantilla()!.caracteristicas.length; j++) {
            const iBase = this.plantilla()!.caracteristicas[j];
            const codigoDepende: PropiedadDTO[] | null = PlantillaHelper.buscarValorMultipleFromManyKeys(
                iBase.propiedades,
                [PlantillaHelper.DEPENDE, PlantillaHelper.INFORMATIVE_DATA, PlantillaHelper.UPDATE_INFORMATIVE_FIELD]
            );
            if (codigoDepende) {
                let iCampoDependiente; // Identifico el campo dependiente
                for (let index = 0; index < this.dynamicControls.length; index++) {
                    const iFieldDependiente: IDynamicControl = this.dynamicControls[
                        index
                    ];
                    if (iFieldDependiente.structure.codigo === iBase.codigo) {
                        iCampoDependiente = iFieldDependiente;
                        break;
                    }
                }
                if (iCampoDependiente) {
                    for (let z = 0; z < codigoDepende.length; z++) {
                        const codigo = codigoDepende[z];
                        for (let k = 0; k < this.dynamicControls.length; k++) {
                            const iFieldReferenciado = this.dynamicControls[k];
                            if (iFieldReferenciado.structure.llaveTabla === codigo.valor) {
                                iFieldReferenciado.adicionarListener(iCampoDependiente);
                                break;
                            }
                        }
                    }
                }
            }
        }
    }
    /*******************************  ACTIONS *********************/

    // Resuelve las propiedades de la plantilla
    resolvePropiertiesForm() {

        this.esRol.set(!PlantillaHelper.isEmpty(this.plantilla()!.propiedades, PlantillaHelper.PLANTILLA_TIPO_ROL));

        this.canMassive.set(!PlantillaHelper.isEmpty(this.plantilla()!.propiedades, PlantillaHelper.PERMISO_PLANTILLA_CARGA_MASIVA));
        this.canRelations.set(false);
        if (this.pedido()!.llaveTabla) {
            this.hasVoucher.set(!PlantillaHelper.isEmpty(this.plantilla()!.propiedades, PlantillaHelper.TEMPLATE_VOUCHER));
            this.canRelations.set(!PlantillaHelper.isEmpty(this.plantilla()!.propiedades, PlantillaHelper.RELATIONS_FORMS));
            if (!this.pedido()!.estadoExpediente) {
                // Solo se pueden anular los que estan en estado activo y que no son de un proceso
                if (this.pedido()!.estado === StatesEnum.ACTIVE) {
                    const plantillaEliminar = PlantillaHelper.buscarValor(this.plantilla()!.propiedades, PlantillaHelper.FORM_ANULAR);
                    if (plantillaEliminar) {
                        const tEliminar: DocumentoPlantillaDTO = this.templateService.getTemplate(plantillaEliminar)!;
                        if (tEliminar && !PlantillaHelper.isEmpty(tEliminar.propiedades, PlantillaHelper.PERMISO_PLANTILLA_CREAR)) {
                            const _newtransicion: ProcesoTransicionDTO = new ProcesoTransicionDTO();
                            _newtransicion.imagen = tEliminar.imagen;
                            _newtransicion.plantilla = tEliminar.llaveTabla;
                            _newtransicion.nombre = tEliminar.nombre;
                            this.transiciones.update(t => [...t, _newtransicion]);
                        }
                    }
                } else {
                    const _templateAction = PlantillaHelper.buscarValor(this.plantilla()!.propiedades, PlantillaHelper.FORM_ACTIVATE);
                    if (_templateAction) {
                        const _tAction: DocumentoPlantillaDTO = this.templateService.getTemplate(_templateAction)!;
                        if (_tAction && !PlantillaHelper.isEmpty(_tAction.propiedades, PlantillaHelper.PERMISO_PLANTILLA_CREAR)) {
                            const _newAction: ProcesoTransicionDTO = new ProcesoTransicionDTO();
                            _newAction.imagen = _tAction.imagen;
                            _newAction.plantilla = _tAction.llaveTabla;
                            _newAction.nombre = _tAction.nombre;
                            this.transiciones.update(t => [...t, _newAction]);
                        }
                    }
                }
            } else {
                this.canTransfer.set(!PlantillaHelper.isEmpty(
                    this.plantilla()!.propiedades,
                    PlantillaHelper.PERMISO_PLANTILLA_TRANSFERIR
                ));
                this.canChangeState.set(!PlantillaHelper.isEmpty(
                    this.plantilla()!.propiedades,
                    PlantillaHelper.PERMISO_PLANTILLA_CAMBIAR_ESTADO
                ));
                this.showActions();
            }
        }
    }

    // Cargo en el formulario los botones de accion

    showActions() {

        let _estadollave = this.pedido()!.estadoExpediente;
        if (!_estadollave) _estadollave = this.pedido()!.estado;

        this.getTransitionsOfTemplate(this.plantilla()!, _estadollave, this.pedido()!, false);

        // Lo retire porque se vehia muy feo todas las transiciones juntas
        if (this.pedido()!.llaveTabla && this.pedido()!.estado === 'A') {
            for (let _f = 0; _f < this.pedido()!.caracteristicas.length; _f++) {
                const _element = this.pedido()!.caracteristicas[_f];
                if (_element.campoDTO && _element.campoDTO.tipo === DocumentoPlantillaCaracteristicaEnum.VINCULO) {
                    if (_element.expedientes) {
                        this.getTransitionsOfTemplate(
                            this.templateService.getTemplate(_element.expedientes[0].plantilla)!,
                            _element.expedientes[0].estadoExpediente, _element.expedientes[0], true);
                    } else {
                        //Para no crear una nueva propiedad use el campo del motivo
                        const _property = PlantillaHelper.buscarPropiedad(_element.campoDTO.propiedades, PlantillaHelper.VINCULO_DATA);
                        if (_property &&_property.motivo && !_property.relaciones) {
                            const _templateVinculo = this.templateService.getTemplate(_property.valor)!;
                            if (_templateVinculo) {
                                const _newtransicion: ProcesoTransicionDTO = new ProcesoTransicionDTO();
                                _newtransicion.imagen = _templateVinculo.imagen;
                                _newtransicion.plantilla = _templateVinculo.llaveTabla;
                                _newtransicion.nombre = _property.motivo.toUpperCase();
                                //_newtransicion.documentToTransition = pDocumentTransition;
                                this.transiciones.update(t => [...t, _newtransicion]);
                            }
                        }
                    }
                }
            }
        }
    }

    getTransitionsOfTemplate(pTemplate: DocumentoPlantillaDTO, pState: string, pDocumentTransition: PedidoVentaDTO, pIsVinculo: boolean) {
        const transitions = this.transitionService.getTransitionsOfTemplate(pTemplate, pState, pDocumentTransition, pIsVinculo);
        transitions.forEach(t => this.transiciones.update(ts => [...ts, t]));
    }

    // Se encarga de abrir el formulario de la transicion
    crearPlantilla(pNextTemplate: string, pDocument: PedidoVentaDTO) {
        if (!pNextTemplate) return;
        if (this.formIsModified()) {
            this.notificationCenter.fire('Guarda documento', 'Por favor guarda los cambios del documento antes de crear una nueva accion', 'info');
            return;
        }
        this.auxPlantillaProxima = pNextTemplate;
        this.documentToTransition = pDocument;
        const _nextTemplate: DocumentoPlantillaDTO = this.cargarPlantilla(pNextTemplate);
        if (!_nextTemplate) return;
        // Se supone que la carga asincrona
        const _doc: PedidoVentaDTO = new PedidoVentaDTO();
        _doc.plantilla = pNextTemplate;
        const camposPosibles: DocumentoPlantillaCaracteristicaDTO[] = [];
        let textoCampoPosible: string;

        // Valido que existan caracteristicas con el mismo codigo y lo modifico
        if (_nextTemplate.caracteristicas) {
            for (let i = 0; i < _nextTemplate.caracteristicas.length; i++) {
                const campo = _nextTemplate.caracteristicas[i];
                // Itero por los campos del pedido para ver que tengan el mismo codigo
                if (pDocument.caracteristicas) {
                    for (let j = 0; j < pDocument.caracteristicas.length; j++) {
                        const campoDoc = pDocument.caracteristicas[j];
                        if (campo.codigo === campoDoc.campoDTO.codigo) {
                            if (!_doc.caracteristicas) {
                                _doc.caracteristicas = [];
                            }
                            campoDoc.principal = null as any;
                            _doc.caracteristicas.push(campoDoc);
                            break;
                        }
                    }
                }

                textoCampoPosible = this.validateIsPossibleField(campo, pDocument.plantilla);
                if (textoCampoPosible) {
                    if (textoCampoPosible === this.CAMPO_POSIBLE_MENOR_PRIORIDAD) {
                        camposPosibles.push(campo);
                    } else {
                        camposPosibles.unshift(campo);
                    }
                }
            }
        }


        if (camposPosibles.length !== 0) {
            const campoTransicion: DocumentoPlantillaCaracteristicaDTO = camposPosibles[0];
            if (!_doc.caracteristicas) _doc.caracteristicas = [];

            for (let k = 0; k < _doc.caracteristicas.length; k++) {
                const campoDocumento = _doc.caracteristicas[k];
                if (campoDocumento.campoDTO.codigo === campoTransicion.codigo) {
                    // pedidoVenta.caracteristicas.removeItem(campoDocumento);
                    _doc.caracteristicas = _doc.caracteristicas.filter(function (value) {
                        return value.llaveTabla !== campoDocumento.llaveTabla;
                    });
                    break;
                }
            }

            const campoBase: PedidoVentaCaracteristicaDTO = new PedidoVentaCaracteristicaDTO();
            campoBase.campoDTO = campoTransicion;

            if (pDocument.dinero) campoBase.valorNumero = pDocument.dinero.saldo;

            if (PlantillaHelper.isEmpty(campoTransicion.propiedades, PlantillaHelper.MULTIPLE)) {
                campoBase.valorText = pDocument.nombre;
                // Coloco el valor opcion para que el tipo proceso identifique la opcion
                campoBase.valorOpcion = pDocument.llaveTabla;
            } else {
                campoBase.expedientes = [];
                campoBase.expedientes.push(pDocument);
            }
            _doc.caracteristicas.push(campoBase);
        }
        this.dialog.open(FormComponent, documentFormDialogConfig(_doc, {
            close2Save: true,
            closeAfterSave: this.closeAfterSave,
        }))
            .afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe((res) => {
            if (res && this.dialogRef) {
                this.closeForm();
                if (!this.close2Save) {
                    if (res && res.data && res.data.messages) { this.pedido()!.messages = res.data.messages; this.messages.set(res.data.messages); }
                    else { this.pedido()!.messages = null as any; this.messages.set(null); }
                    this.dialog.open(FormComponent, documentFormDialogConfig(this.pedido()!));
                }
            }
        });
    }

    // Solo lo uso en crear plantilla siguiente asi que puedo ver como optimizar despues
    validateIsPossibleField(campo: DocumentoPlantillaCaracteristicaDTO, plantilla: string): string {
        if (!campo || campo.tipo !== DocumentoPlantillaCaracteristicaEnum.PROCESO) return null!;

        const propAuxiliarTemplates: PropiedadDTO[] | null = PlantillaHelper.buscarValorMultiple(campo.propiedades, PlantillaHelper.PLANTILLA_AUXILIAR);
        if (!propAuxiliarTemplates || propAuxiliarTemplates.length === 0) {
            return this.CAMPO_POSIBLE_MENOR_PRIORIDAD; // necesito identificarle cual es el codigo y avece era un vacio
        }
        for (let index = 0; index < propAuxiliarTemplates.length; index++) {
            const param = propAuxiliarTemplates[index];
            if (param.valor === plantilla) {
                return param.valor;
            }
        }
        return null!;
    }

    /*******************************REPORT *************/
    getReports() {
        if (this.plantilla()) {
            if (this.plantilla()!.reportes && this.plantilla()!.reportes.length !== 0) {
                const visible = this.reportService.filterByState(this.plantilla()!.reportes, this.pedido()?.estadoExpediente);
                visible.forEach(r => this.reportes.update(rs => [...rs, r]));
            }
        }
    }

    showReport(reporte: ReporteBaseDTO) {
            this.reportService.openReport(reporte, this.pedido()!.llaveTabla);
    }

    showMassive() {
        if (!this.canMassive()) {
            return;
        }

        const existingDialog = this.dialog.getDialogById(MASSIVE_LOAD_DIALOG_ID);
        if (existingDialog) {
            existingDialog.componentInstance.restoreDialog();
            this.dialogRef?.close();
            return;
        }
        if (massiveLoadDialogOpening) {
            return;
        }

        massiveLoadDialogOpening = true;
        const dialog = this.dialog;
        const formDialog = this.dialogRef;
        const templateId = this.plantilla()!.llaveTabla;
        void import('app/massiveload/components/massiveload-view/massive.component').then(
            ({ MassiveComponent }) => {
                const openMassiveDialog = () => {
                    const activeDialog = dialog.getDialogById(MASSIVE_LOAD_DIALOG_ID);
                    if (activeDialog) {
                        activeDialog.componentInstance.restoreDialog();
                        massiveLoadDialogOpening = false;
                        return;
                    }

                    dialog.open(MassiveComponent, {
                        id: MASSIVE_LOAD_DIALOG_ID,
                        width: '95vw',
                        maxWidth: '98vw',
                        height: '90vh',
                        maxHeight: '92vh',
                        panelClass: 'massive-load-dialog-panel',
                        data: { templateId },
                    });
                    massiveLoadDialogOpening = false;
                };

                if (formDialog) {
                    formDialog.afterClosed().subscribe(openMassiveDialog);
                    formDialog.close();
                } else {
                    openMassiveDialog();
                }
            },
            error => {
                massiveLoadDialogOpening = false;
                throw error;
            }
        );
    }


    showTransfer() {
        if (this.canTransfer()) {
            this.dialog.open(TransferFormComponent, {
                disableClose: false,
                data: {
                    document: this.pedido()!.llaveTabla,
                    state: this.pedido()!.estadoExpediente,
                    template: this.pedido()!.plantilla,
                },
            }).afterClosed()
                .pipe(takeUntilDestroyed(this._destroyRef))
                .subscribe((res) => {
                    if (res) {
                        this.closeForm();
                    }
                });
        }
    }

    showTrace() {
        this.dialog.open(TrazabilityComponent, {
            maxHeight: '94vh',
            data: {
                document: this.pedido()!.llaveTabla,
                template: this.pedido()!.plantilla,
                documentName: this.pedido()!.nombre,
                documentState: this.pedido()!.estadoNombre,
                state: this.pedido()!.estado,
            },
        });
    }

    showChangeState() {
        if (this.canChangeState()) {
            if (this.isChangeState()) {
                this.isChangeState.set(false);
            } else {
                this.isChangeState.set(true);
            }
        }
    }

    showRelations() {
        if (!this.canRelations()) {
            return;
        }
        this.isChangeState.set(false);
        const plantilla = this.plantilla();
        const documento = this.pedido();
        if (!plantilla || !documento) {
            return;
        }

        const data: RelationsDialogData = { plantilla, documento };
        this.dialog.open(RelationsComponent, {
            data,
            width: '360px',
            maxWidth: 'calc(100vw - 32px)',
            maxHeight: '70vh',
            position: { top: '72px', right: '16px' },
            panelClass: 'relations-popover',
            hasBackdrop: true,
            backdropClass: 'relations-popover-backdrop',
            autoFocus: false,
        });
    }

    autoCompleteDisplayChangeState(item: ProcesoEstadoDTO): string {
        if (!item) {
            return '';
        }
        return item.nombre;
    }

    changeState() {
        if (this.canChangeState()) {
            const formData = this.changeStateForm!.value;
            if (!formData.estadoFinal || !formData.estadoFinal.llaveTabla) {
                this.notificationCenter.fire('Nuevo estado', 'Selecciona el nuevo responsable', 'info');
            } else {
                const ajuste: PedidoVentaAjusteDTO = new PedidoVentaAjusteDTO();
                ajuste.documento = this.pedido()!.llaveTabla;
                ajuste.estadoFinal = formData.estadoFinal!.llaveTabla!;
                ajuste.motivo = formData.motivo!;
                this.changeStateIsLoading.set(true);
                this.api.ajustarEstado(ajuste)
                    .pipe(takeUntilDestroyed(this._destroyRef))
                    .subscribe({
                    next: () => {
                        this.closeForm(this.pedido());
                        this.changeStateIsLoading.set(false);
                    },
                    error: () => { this.changeStateIsLoading.set(false); }
                });
            }
        }
    }


    getURLDocument(): string {
        return window.location.origin + this.tenantUrlService.prefix + '/main/' + this.plantilla()!.llaveTabla + '/' + this.pedidoBase!.llaveTabla;
    }


    sendWhatsApp() {
        const url = 'whatsapp://send?text=' + this.getURLDocument();
        window.open(url, "_blank");
    }

    copyUrl() {
        this.copier.copyText(this.getURLDocument()).then(ok => {
            if (ok) {
                this.notificationCenter.fire({
                    position: 'top-end',
                    icon: 'info',
                    title: 'Ya puedes pegar tu link al correo o compartirlo en tus redes sociales',
                    showConfirmButton: false,
                    timer: 1000,
                    backdrop: false
                });
            }
        });
    }

    copyName() {
        if (this.pedido()) {
            this.copier.copyText(this.pedido()!.nombre).then(ok => {
                if (ok) {
                    this.notificationCenter.fire({
                        position: 'top-end',
                        icon: 'success',
                        title: this.pedido()!.nombre + ' Copiado al portapeles',
                        showConfirmButton: false,
                        timer: 1000,
                        backdrop: false
                    });
                }
            });
        }
    }

    toogleScreen() {
        const isFullScreen = !this.fullScreen();
        this.fullScreen.set(isFullScreen);
        this.getSizePop();
        if (!this.dialogRef) {
            return;
        }

        if (isFullScreen) {
            this.dialogRef.addPanelClass('form-fullscreen-dialog');
            this.dialogRef.updateSize('100vw', '100vh');
        } else {
            this.dialogRef.removePanelClass('form-fullscreen-dialog');
            this.dialogRef.updateSize();
        }
    }

    reloadScreen(pTemplate?: string) {
        if (!this.dialogRef) {
            const pedido = this.pedido();
            if (!pedido?.plantilla || !pedido.llaveTabla) {
                this.closeForm();
                return;
            }
            const path = pTemplate
                ? ['/document', pedido.plantilla, pedido.llaveTabla, 'transition', pTemplate]
                : ['/document', pedido.plantilla, pedido.llaveTabla, 'reload'];
            void this._router.navigate(path, {
                state: { returnUrl: history.state?.returnUrl },
            });
            return;
        }
        this.dialogRef.close();
        this.dialog.open(FormComponent, documentFormDialogConfig(this.pedido()!, { openQuickTransitionAfterSave: pTemplate ?? null }))
            .afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({ error: () => {} });
    }


    getSizePop() {
        if (this.fullScreen()) {
            this.styleSizePop = 'width: 100%;';
        } else {
            this.styleSizePop = '';
        }
        //if(this.drawerOpened) {this.styleSizePop = this.styleSizePop + 'height:90vh;';}
    }

    @HostListener('document:keydown', ['$event'])
    handleKeyboardEvent(event: KeyboardEvent) {
        if (event.key !== 'Escape' || !this.dialogRef || FormComponent.handledEscapeEvents.has(event)) {
            return;
        }

        const openDialogs = this.dialog.openDialogs;
        if (openDialogs[openDialogs.length - 1] !== this.dialogRef) {
            return;
        }

        FormComponent.handledEscapeEvents.add(event);
        this.closeForm(false);
    }

    abrirUsuario(pUsuario: string) {
        this.userApi.searchUserByRol(pUsuario)
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({ next: (contact) => {
            this.dialog.open(ContactsDetailsComponent, { maxHeight: '90vh', data: { key: contact.llaveTabla } })
                .afterClosed()
                .pipe(takeUntilDestroyed(this._destroyRef))
                .subscribe({ error: () => {} });
        }, error: () => {} });
    }

    openDiagram(): void {
        const procesoId = this.plantilla()?.proceso;
        if (!procesoId) return;
        closeOpenDialog(this.dialog, BpmDiagramComponent);
        this.dialog.open(BpmDiagramComponent, {
            width: '92vw',
            height: '84vh',
            maxWidth: '98vw',
            panelClass: 'bpm-dialog',
            data: { procesoId },
        });
    }


    duplicate() {

        const _doc: PedidoVentaDTO = new PedidoVentaDTO();
        _doc.plantilla = this.plantilla()!.llaveTabla;
        _doc.caracteristicas = [];

        for (let k = 0; k < this.pedido()!.caracteristicas.length; k++) {
            const campoDocumento = this.pedido()!.caracteristicas[k];
            const block = !PlantillaHelper.isEmpty(
                campoDocumento.campoDTO.propiedades,
                PlantillaHelper.PERMISO_CAMPO_BLOQUEAR
            );
            if (campoDocumento.campoDTO
                && !block
                && (campoDocumento.campoDTO.tipo === DocumentoPlantillaCaracteristicaEnum.FECHA
                    || campoDocumento.campoDTO.tipo === DocumentoPlantillaCaracteristicaEnum.NUMERO
                    || campoDocumento.campoDTO.tipo === DocumentoPlantillaCaracteristicaEnum.PROCESO
                    || campoDocumento.campoDTO.tipo === DocumentoPlantillaCaracteristicaEnum.TEXTO
                    || campoDocumento.campoDTO.tipo === DocumentoPlantillaCaracteristicaEnum.PRODUCTO
                    || campoDocumento.campoDTO.tipo === DocumentoPlantillaCaracteristicaEnum.CONFIGURACION
                )
            ) {
                const campoBase: PedidoVentaCaracteristicaDTO = new PedidoVentaCaracteristicaDTO();
                campoBase.campo = campoDocumento.campo;
                if (!campoDocumento.dependientes && !(campoDocumento.campoDTO.tipo === DocumentoPlantillaCaracteristicaEnum.PROCESO && !campoDocumento.valorOpcion)) {
                    campoBase.valorText = campoDocumento.valorText;
                    campoBase.valorNumero = campoDocumento.valorNumero;
                    campoBase.valorFecha = campoDocumento.valorFecha;
                    campoBase.valorOpcion = campoDocumento.valorOpcion;
                }
                if (campoDocumento.campoDTO.tipo === DocumentoPlantillaCaracteristicaEnum.PRODUCTO) {
                    campoBase.detalles = (campoDocumento.detalles ?? []).map((detalle) => {
                        const copia = new DetallePedidoVentaDTO();
                        copia.estado = detalle.estado;
                        copia.producto = detalle.producto;
                        copia.productoTercero = detalle.productoTercero;
                        copia.productoCodigo = detalle.productoCodigo;
                        copia.productoImagen = detalle.productoImagen;
                        copia.productoDocumento = detalle.productoDocumento;
                        copia.nombre = detalle.nombre;
                        copia.cantidad = detalle.cantidad;
                        copia.cantidadPromocion = detalle.cantidadPromocion;
                        copia.cantidadPromocionBase = detalle.cantidadPromocionBase;
                        copia.cantidadTotal = detalle.cantidadTotal;
                        copia.valorMinimo = detalle.valorMinimo;
                        copia.valorTotal = detalle.valorTotal;
                        copia.valorUnitario = detalle.valorUnitario;
                        copia.valorMaximo = detalle.valorMaximo;
                        copia.plantilla = detalle.plantilla;
                        copia.valorSubtotal = detalle.valorSubtotal;
                        copia.tarifas = detalle.tarifas?.map((tarifa) => ({ ...tarifa }));
                        copia.campo = detalle.campo;
                        copia.plantillaDetalle = detalle.plantillaDetalle;
                        copia.detalleId = detalle.detalleId;
                        copia.propiedades = detalle.propiedades?.map((propiedad) => ({ ...propiedad }));

                        if (detalle.documentoDetalle) {
                            copia.documentoDetalle = new PedidoVentaDTO();
                            copia.documentoDetalle.estadoExpediente = detalle.documentoDetalle.estadoExpediente;
                            copia.documentoDetalle.plantilla = detalle.documentoDetalle.plantilla;
                            copia.documentoDetalle.caracteristicas =
                                (detalle.documentoDetalle.caracteristicas ?? []).map((campoDetalle) => {
                                    const campoCopia = new PedidoVentaCaracteristicaDTO();
                                    campoCopia.campo = campoDetalle.campo;
                                    campoCopia.campoDTO = campoDetalle.campoDTO;
                                    campoCopia.valorOpcion = campoDetalle.valorOpcion;
                                    campoCopia.valorAuxiliar = campoDetalle.valorAuxiliar;
                                    campoCopia.valorFecha = campoDetalle.valorFecha;
                                    campoCopia.valorNumero = campoDetalle.valorNumero;
                                    campoCopia.valorText = campoDetalle.valorText;
                                    campoCopia.modificado = campoDetalle.modificado;
                                    campoCopia.principal = campoDetalle.principal;
                                    return campoCopia;
                                });
                        }

                        return copia;
                    });
                }
                _doc.caracteristicas.push(campoBase);
            }
        }
        this.dialog.open(FormComponent, documentFormDialogConfig(_doc))
            .afterClosed()
            .pipe(takeUntilDestroyed(this._destroyRef))
            .subscribe({ error: () => {} });
    }

    public reviewFieldsVisibility() {
        let sectionIsInvisible = false;
        for (let i = 0; i < this.dynamicControls.length; i++) {
            const element = this.dynamicControls[i];
            if (element.structure.tipo === DocumentoPlantillaCaracteristicaEnum.SECCION) { //verifica que sea seccion   
                if (element.isInvisible) {
                    sectionIsInvisible = element.isInvisible;  //si la seccion es inivisible invisibiliza toda la seccion
                } else {
                    sectionIsInvisible = element.isSectionInvisible; //si la seccion no es inivisible invisibiliza toda la seccion solo al colapsar
                }
            } else {
                element.isSectionInvisible = sectionIsInvisible; //solo si no es seccion se invisibiliza 
            }

        }
    }

}
