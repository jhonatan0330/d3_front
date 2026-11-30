import { inject } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { catchError, Observable, throwError } from 'rxjs';
import { tap } from 'rxjs/operators';
import { NotificationCenterService } from 'app/notification/business/notification-center.service';
import { NetworkConnectivityService } from 'app/shared/network-connectivity.service';
import { LoginService } from '../authentication/login.service';

const SAFE_RETRY_METHODS = new Set(['GET', 'HEAD']);

export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const jwtAuth = inject(LoginService);
  const notificationCenter = inject(NotificationCenterService);
  const networkConnectivity = inject(NetworkConnectivityService);

  const execute = (): Observable<HttpEvent<unknown>> => next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) {
        networkConnectivity.markNetworkAvailable();
      }
    }),
    catchError((error: HttpErrorResponse) => {
      if (error.status === 0) {
        networkConnectivity.markNetworkIssue();

        if (SAFE_RETRY_METHODS.has(req.method.toUpperCase())) {
          return networkConnectivity.waitForRetry(execute);
        }
      }

      let errorMessage = '';
      if (error.status === 401) {
        jwtAuth.signout();
      } else if (error.error &&  error.error.message) { // client-side error
        errorMessage = error.error.message;
        if (errorMessage.indexOf('CODE:caud_usuario') !== -1 || errorMessage.indexOf("Required request header 'Authorization'") !== -1) {
          jwtAuth.signout();
        } else{
          if (errorMessage.indexOf('CODE:private_user') !== -1 || errorMessage.indexOf("Required request header 'Authorization'") !== -1) {
            jwtAuth.signout();
            //this.templateService.clear();
          } else{
            let showButton = true;
            if(errorMessage.indexOf("ERROR: NOT_OK")!==-1) {
              errorMessage = errorMessage.substring(errorMessage.indexOf("ERROR: NOT_OK") + "ERROR: NOT_OK".length);
              showButton = false;
              const audio = new Audio();
              audio.src = 'assets/audio/incorrect.mp3';
              audio.load();
              audio.play();
            }
            notificationCenter.error(errorMessage, error.error.detail);
          }
        }
      } else { // backend error
        errorMessage = `Connection error: ${error.status} ${error.message}`;
        if (error.status === 404 && error.message.indexOf('assets/conf.xml') !== -1) {

        } else {
          notificationCenter.info('Error de conexion', errorMessage);
        }
      }
      return throwError(() => errorMessage);
    })
  );

  return execute();
};
