import {  Component, ElementRef, HostListener, OnInit, ChangeDetectionStrategy, inject, viewChild, signal, effect, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PlantillaHelper } from 'app/shared/plantilla-helper';
import { BaseComponent } from '../base/base.component';
import { NgxImageCompressService } from 'ngx-image-compress';
import SignaturePad from 'signature_pad';
import { LocalStoreService } from 'app/shared/local-store.service';
import { formatImageUrl, ImageFormatPipe } from 'app/shared/local-image';
import { FormsModule } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';
import { TitleCasePipe } from '@angular/common';
import { UploadService } from 'app/upload/upload.api';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { PedidoVentaCaracteristicaDTO } from 'app/document/document.types';

@Component({
    selector: 'app-archivo',
    templateUrl: './archivo.component.html',
    styles: [`
    canvas {
      touch-action: none; /* evita scroll en móviles */
    }

    .image-zoom-container img {
      transform-origin: center;
      transition: transform 200ms ease-out;
    }

    .image-zoom-container.is-zoomed img,
    .image-zoom-container.is-panning img {
      transform: translate(var(--pan-x), var(--pan-y)) scale(var(--zoom-scale));
      z-index: 10;
      cursor: grab;
    }

    .image-zoom-container {
      cursor: zoom-in;
    }

    .image-zoom-container.is-zoomed {
      cursor: grab;
    }

    .image-zoom-container.is-panning img {
      cursor: grabbing;
      transition: none;
    }

    .image-zoom-container.is-panning {
      z-index: 10;
    }

    @media (prefers-reduced-motion: reduce) {
      .image-zoom-container img {
        transition: none;
      }
    }
  `],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [FormsModule,MatIcon,TitleCasePipe,ImageFormatPipe]
})
export class ArchivoComponent extends BaseComponent implements OnInit {
  private uploadApi = inject(UploadService);
  private imageCompress = inject(NgxImageCompressService);
  private ls = inject(LocalStoreService);
  private notificationCenter = inject(NotificationCenterService);
  private readonly notifiedDependencies = new Set<string>();

  readonly signatureCanvas = viewChild<ElementRef<HTMLCanvasElement>>('signatureCanvas');
  signaturePad?: SignaturePad;

  static SEPARADOR = ';;';

  multipleFiles = signal(false);
  isDraggingFiles = signal(false);
  readonly imageZoomLevels = [2, 4, 8] as const;
  readonly imageZoom = signal(2);
  readonly imagePan = signal({ x: 0, y: 0 });
  readonly zoomedImage = signal<unknown | null>(null);
  readonly activePanItem = signal<unknown | null>(null);
  isImagePanning = signal(false);
  private imagePanMoved = false;
  private ignoreNextZoomClick = false;
  private imagePanStart: {
    pointerId: number;
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
  } | null = null;
  validateOrientation: string;
  firma = signal(false);
  saveToSelect = false;
  maximoSize: number;
  porcentajeCalidad: number | undefined;
  source = signal<string | null>(null);
  filtroExtension = signal('');
  isEnd = signal(false);
  files = signal<any[]>([]);

  // PreviewImage
  selectedFiles: FileList;
  currentIndex: number;

  //load url
  allowUrlTextFromUser = signal(false);
  isLoadingUrl = signal(false);
  urlText = '';

  constructor() {
    super();
    effect(() => {
        const canvas = this.signatureCanvas();

        if (!canvas || this.signaturePad) {
            return;
        }

        this.signaturePad = new SignaturePad(canvas.nativeElement);
        this.resizeCanvas();
    });
  }

  setImageZoom(level: number): void {
    this.imageZoom.set(level);
    this.imagePan.set({ x: 0, y: 0 });
  }

  isImageZoomed(item: unknown): boolean {
    return this.zoomedImage() === item;
  }

  toggleImageZoom(item: unknown): void {
    if (this.ignoreNextZoomClick) {
      this.ignoreNextZoomClick = false;
      return;
    }

    this.zoomedImage.set(this.isImageZoomed(item) ? null : item);
    this.imagePan.set({ x: 0, y: 0 });
  }

  startImagePan(event: PointerEvent, item: unknown): void {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !this.isImageZoomed(item)) {
      return;
    }

    const container = event.currentTarget as HTMLElement;
    if (event.target !== container.querySelector('img')) {
      return;
    }

    event.preventDefault();
    this.imagePanMoved = false;
    this.activePanItem.set(item);
    this.imagePanStart = {
      pointerId: event.pointerId,
      pointerX: event.clientX,
      pointerY: event.clientY,
      panX: this.imagePan().x,
      panY: this.imagePan().y
    };
    container.setPointerCapture(event.pointerId);
    this.isImagePanning.set(true);
  }

  moveImagePan(event: PointerEvent): void {
    const start = this.imagePanStart;
    if (!start || event.pointerId !== start.pointerId) {
      return;
    }

    const container = event.currentTarget as HTMLElement;
    const image = container.querySelector('img');
    if (!image) {
      return;
    }

    const scale = this.imageZoom();
    const maxX = Math.max(0, (image.clientWidth * scale - container.clientWidth) / 2);
    const maxY = Math.max(0, (image.clientHeight * scale - container.clientHeight) / 2);
    const x = start.panX + event.clientX - start.pointerX;
    const y = start.panY + event.clientY - start.pointerY;
    this.imagePanMoved ||= Math.hypot(event.clientX - start.pointerX, event.clientY - start.pointerY) > 3;

    this.imagePan.set({
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y))
    });
  }

  endImagePan(event: PointerEvent): void {
    if (this.imagePanStart?.pointerId !== event.pointerId) {
      return;
    }

    this.ignoreNextZoomClick = event.type === 'pointerup' && this.imagePanMoved;
    this.imagePanStart = null;
    this.activePanItem.set(null);
    this.isImagePanning.set(false);
  }

  ngOnInit(): void {
    super.ngOnInit();

    if (this.isEnabled && !this.formIsEnabled) {
      this.isEnabled = false;
    }
    this.multipleFiles.set(
      this.obtenerPropiedad(PlantillaHelper.MULTIPLE_FILE) != null);
    this.allowUrlTextFromUser.set(
      this.obtenerPropiedad(PlantillaHelper.ARCHIVO_URL_USUARIO) != null);
    this.firma.set(this.obtenerPropiedad(PlantillaHelper.ARCHIVO_FIRMA) != null);
    this.saveToSelect = !this.isEmpty(this.obtenerValor(PlantillaHelper.SAVE_TO_SELECT));
    this.validateOrientation = this.obtenerValor(
      PlantillaHelper.VALIDATE_ORIENTATION
    );
    this.maximoSize = Number(
      this.obtenerValor(PlantillaHelper.ARCHIVO_TAMANO_MAXIMO)
    );
    this.porcentajeCalidad = Number(
      this.obtenerValor(PlantillaHelper.PORCENTAJE_CALIDAD)
    );
    if (this.porcentajeCalidad && this.porcentajeCalidad > 100) {
      this.porcentajeCalidad = undefined;
    }
    this.filtroExtension.set(this.obtenerValor(PlantillaHelper.ARCHIVO_TIPO));
    if (!this.isEmpty(this.filtroExtension())) {
      const extensiones = this.filtroExtension().split(',');
      let extensionFilter = '';
      for (let i = 0; i < extensiones.length; i++) {
        const extension = extensiones[i];
        if (extension.indexOf("*") < 0) { extensionFilter + '.'; }
        extensionFilter = extensionFilter + extension + ',';
      }
      this.filtroExtension.set(extensionFilter);
    } else {
      this.filtroExtension.set('.pdf,.png,.jpg,.jpeg');
    }
    if (this.maximoSize === 0) {
      this.maximoSize = 1024;
    }
    this.source.set(this.data.valorText);
    const defaultValue = this.obtenerPropiedad(PlantillaHelper.DEFAULT);
    if (defaultValue && !this.data.principal && !this.data.valorText) {
      this.source.set(defaultValue.valor);
      this.data.valorText = defaultValue.valor;
    }
    this.actualizarVista();
  }


  @HostListener('window:resize')
  onResize() {
    this.resizeCanvas();
  }

resizeCanvas(): void {
    const signatureCanvas = this.signatureCanvas();

    if (!signatureCanvas) {
        return;
    }

    const canvas = signatureCanvas.nativeElement;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);

    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;

    canvas.getContext('2d')?.scale(ratio, ratio);
}

  handleFileInput(files: FileList) {
    // En caso que no escoja nada
    if (files.length === 0) {
      return;
    }

    if (this.maximoSize) {
      for (let j = 0; j < files.length; j++) {
        const iFile: File = files.item(j)!;
        if (iFile.size / 1024 > this.maximoSize) {
          this.notificationCenter.fire(
            'Espacio maximo superado.',
            iFile.name + '.  ' + this.maximoSize + 'KB. - ' + iFile.size / 1024,
            'error'
          );
          return;
        }
      }
    }
    this.selectedFiles = files;
    this.currentIndex = 0;
    if (!this.multipleFiles() && this.files().length !== 0) {
      this.deleteFile(this.files()[0]);
    }
    this.sincronizeFiles();
  }

  onFileDragEnter(event: DragEvent): void {
    if (!this.containsFiles(event)) {
      return;
    }
    event.preventDefault();
    if (this.isEnabled && !this.isEnd() && !this.isLoading()) {
      this.isDraggingFiles.set(true);
    }
  }

  onFileDragOver(event: DragEvent): void {
    if (!this.containsFiles(event)) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = this.isEnabled && !this.isEnd() && !this.isLoading() ? 'copy' : 'none';
    }
  }

  onFileDragLeave(event: DragEvent): void {
    if (!this.containsFiles(event)) {
      return;
    }
    const dropTarget = event.currentTarget as HTMLElement;
    if (event.relatedTarget instanceof Node && dropTarget.contains(event.relatedTarget)) {
      return;
    }
    this.isDraggingFiles.set(false);
  }

  onFileDrop(event: DragEvent): void {
    if (!this.containsFiles(event)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingFiles.set(false);

    if (!this.isEnabled || this.isEnd() || this.isLoading()) {
      return;
    }
    const files = event.dataTransfer?.files;
    if (files?.length) {
      this.handleFileInput(files);
    }
  }

  private containsFiles(event: DragEvent): boolean {
    return Array.from(event.dataTransfer?.types ?? []).includes('Files');
  }

  validateOrientationHandler(image, item) {
    if (this.validateOrientation && this.isEnabled) {
      if (this.validateOrientation === '1') {
        if (image.width < image.height) {
          this.notificationCenter.fire(
            'Orientacion Horizontal',
            'El ancho de la imagen es menor al alto. ' +
            image.width +
            'x' +
            image.height,
            'error'
          );
          this.deleteFile(item);
          return;
          // this.remove2ValidateOrientation(image.name);
        }
      } else {
        if (image.width > image.height) {
          this.notificationCenter.fire(
            'Orientacion Vertical',
            'El alto de la imagen es menor al ancho. ' +
            image.width +
            'x' +
            image.height,
            'error'
          );
          this.deleteFile(item);
          return;
          // this.remove2ValidateOrientation(image.name);
        }
      }
    }
    this.uploadFileToActivity(item);
  }

  remove2ValidateOrientation(pName: string) {
    if (this.files().length === 0) {
      return;
    }
    for (let i = 0; i < this.files().length; i++) {
      const element = this.files()[i];
      if (element.url === pName) {
        this.deleteFile(element);
        break;
      }
    }
  }

  sincronizeFiles() {
    if (!this.selectedFiles || this.selectedFiles.length <= this.currentIndex) {
      return;
    }
    const iFile: File = this.selectedFiles.item(this.currentIndex)!;
    this.currentIndex = this.currentIndex + 1;
    if (iFile.type.match(/image\/*/)) {
      const reader = new FileReader();
      reader.readAsDataURL(iFile);
      reader.onload = (_event) => {
        if (this.porcentajeCalidad) {
          this.compressFile(reader.result, iFile.name);
        } else {
          this.addFileToTable(iFile.name, reader.result, iFile);
        }
      };
    } else {
      this.uploadFileToActivity(this.addFileToTable(iFile.name, null, iFile));
    }
    this.sincronizeFiles();
  }

  compressFile(image, fileName) {
    const orientation = -1;
    this.imageCompress.compressFile(image, orientation, this.porcentajeCalidad, this.porcentajeCalidad).then(
      result => {
        // call method that creates a blob from dataUri
        //const imageBlob = this.dataURItoBlob(result);
        //imageFile created below is the new compressed file which can be send to API in form data
        //const imageFile = new File([result], fileName, { type: imageBlob.type });
        this.addFileToTable(fileName, result, null);
      });
  }

  //Esto es casi lo mismo que b64toFile
  dataURItoBlob(dataURI) {
    // convert the data URL to a byte string
    const byteString = window.atob(dataURI.split(',')[1]);

    // pull out the mime type from the data URL
    const mimeString = dataURI.split(',')[0].split(':')[1].split(';')[0];

    // Convert to byte array
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }

    // Create a blob that looks like a file.
    const blob = new Blob([ab], { type: mimeString });
    blob['lastModifiedDate'] = new Date().toISOString();
    blob['name'] = 'file';

    // Figure out what extension the file should have
    switch (blob.type) {
      case 'image/jpeg':
        blob['name'] += '.jpg';
        break;
      case 'image/png':
        blob['name'] += '.png';
        break;
    }
    return blob;
  }


  addFileToTable(pName: string, pBlob, pFile): any {
    const item = {
      url: pName,
      index: this.files().length + 1,
      file: pFile,
      blob: pBlob,
      isLoading: true,
    };
    this.files.update(f => [...f, item]);
    if (!this.multipleFiles()) {
      this.isEnd.set(true);
    }
    return item;
  }

  hasPendingLoadFiles(): boolean {
    if (this.files().length !== 0) {
      for (let j = 0; j < this.files().length; j++) {
        const iFile = this.files()[j];
        if (iFile.isLoading) {
          return true;
        }
      }
    }
    return false;
  }

  uploadFileToActivity(fileToUpload: any) {
    if (fileToUpload.isLoading) {
      let internalFile = fileToUpload.file;
      if (!internalFile && fileToUpload.blob) {
        internalFile = this.b64toFile(fileToUpload.blob);
      }
      this.uploadApi.subirArchivo(internalFile)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(
        (data) => {
          const returnedData = data;
          if (!this.source()) {
            this.source.set(returnedData.url);
            this.isLoading.set(false);
          } else {
            // Sucede que llegaba y como era lenta la carga entonces se duplicaban
            if (this.multipleFiles()) {
              this.source.set(this.source() + ArchivoComponent.SEPARADOR + returnedData.url);
            } else {
              this.source.set(returnedData.url);
            }
          }
          this.files.update(files => files.map(file =>
            file === fileToUpload
              ? { ...file, isLoading: false, url: returnedData.url }
              : file
          ));
          this.actualizar();
          this.saveFormAfterSelection();
          // this.currentIndex = this.currentIndex + 1;
          // this.uploadFileToActivity();
          
        },
        (error) => {
          this.isLoading.set(false);
          this.files.update(files => files.map(file =>
            file === fileToUpload
              ? { ...file, isLoading: false, message: error }
              : file
          ));
          alert(error);
        }
      );
    }
  }

  actualizar() {
    const _source = this.source();
    if (_source != null) {
      let nuevoValor: string | null = _source;
      if (
        nuevoValor.length > 2 &&
        nuevoValor.substr(nuevoValor.length - 2) ===
        ArchivoComponent.SEPARADOR
      ) {
        nuevoValor = nuevoValor.substr(0, nuevoValor.length - 2);
      }
      if (nuevoValor === '') {
        nuevoValor = null;
      }
      this.source.set(nuevoValor);
    }
    if (this.data.valorText !== this.source()) {
      this.data.valorText = this.source()!;
      this.avisarModificacion();
      // this.actualizarVista();
    }
  }

  actualizarVista() {
    this.files.set([]);
    this.isEnd.set(false);
    const _source = this.source();
    if (_source) {
      const items: string[] = _source.split(ArchivoComponent.SEPARADOR);
      const _files: any[] = [];
      for (let i = 0; i < items.length; i++) {
        const iSource = items[i];
        if (iSource) {
          _files.push({
            url: iSource,
            index: i + 1,
            file: null,
            isLoading: false,
          });
        }
      }
      this.files.set(_files);
      if (!this.multipleFiles()) {
        this.isEnd.set(true);
      }
    }
  }

  openImage(item: any) {
    if (item.blob) {
      return;
    }
    window.open(formatImageUrl(this.ls, item.url), '_blank');
  }

  deleteFile(item: any) {
    const index: number = this.files().indexOf(item);
    if (index !== -1) {
      this.files.update(f => [...f.slice(0, index), ...f.slice(index + 1)]);
    }
    if (!item.isLoading) {
      const _url = item.url;
      const _source = this.source();
      if (_source) {
        let nuevoSource = _source.replace(
          _url + ArchivoComponent.SEPARADOR,
          ''
        );
        nuevoSource = nuevoSource.replace(_url, '');
        this.source.set(nuevoSource);
      }
      this.actualizar();
    }
    this.isEnd.set(false);
  }

  clearSignature() {
    this.signaturePad?.clear();
  }

  takeSignature(): void {
    if (!this.signaturePad) {
        return;
    }

    this.addFileToTable(
        'Signature',
        this.signaturePad.toDataURL(),
        null
    );

    this.clearSignature();
}

  b64toFile(dataURI): File {
    // cast to a File
    return <File>this.dataURItoBlob(dataURI);
  }

  send2Server(): boolean {
    if (this.hasPendingLoadFiles()) {
      this.notificationCenter.fire(
        'Carga de imagenes',
        'Todavia tienes imagenes pendientes por cargar, danos un minuto mas',
        'info'
      );
      return false;
    }
    return true;
  }

  onClickExternal() {
    document.getElementById(this.structure.llaveTabla + '_file')?.click();
  }

  private saveFormAfterSelection(): void {
    if (this.saveToSelect && this.form && !this.hasPendingLoadFiles()) {
      this.form.submit();
    }
  }

  override notificarModificacion(campoFiltro: PedidoVentaCaracteristicaDTO): void {
    const fieldKey = campoFiltro.campoDTO?.llaveTabla ?? campoFiltro.campo;
    if (!fieldKey || !this.relatedFields?.some(field => field.valor === fieldKey)) {
      return;
    }

    this.notifiedDependencies.add(fieldKey);
    if (!this.relatedFields.every(field => this.notifiedDependencies.has(field.valor))) {
      return;
    }

    const allDependenciesSelected = this.relatedFields.every(field =>
      this.data.dependientes?.some(dependent =>
        (dependent.campoDTO?.llaveTabla ?? dependent.campo) === field.valor &&
        !!dependent.valorOpcion
      )
    );
    if (!allDependenciesSelected) {
      return;
    }

    this.notifiedDependencies.clear();
    if (this.isEnabled && !this.isEnd() && !this.isLoading()) {
      this.onClickExternal();
    }
  }

  onClickLoadUrl() {
    if (this.isLoadingUrl()) {
      this.source.set(this.urlText);
      this.actualizarVista();
      this.actualizar();
      this.saveFormAfterSelection();
    }
    this.isLoading.set(!this.isLoadingUrl());
    this.isLoadingUrl.set(!this.isLoadingUrl());
  }

  isImage(url) {
    if (!url) { return false; }
    return /\.(jpg|jpeg|png|webp|avif|gif|svg)$/.test(url.toLowerCase());
  }

}
