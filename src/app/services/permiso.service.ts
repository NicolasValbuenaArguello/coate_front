import { Injectable } from '@angular/core';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class PermisoService {

  paginas:any[]=[];

  constructor(private authService: AuthService) {}

  cargar(){
    this.paginas = this.authService.getPaginas();

  }

  esAdmin(): boolean {
    return this.authService.esAdmin();
  }

  tienePermiso(ruta:string){

  if(this.esAdmin() || this.authService.getRol() === "SUPER"){
    return true;
  }

  const p=this.paginas.find(x=>ruta.startsWith(x.ruta));
  return p?.tiene_permiso ?? p?.permiso ?? p?.ver ?? false;

}
  puedeCrear(ruta:string){

  if(this.esAdmin() || this.authService.getRol() === "SUPER"){
    return true;
  }

  const p=this.paginas.find(x=>ruta.startsWith(x.ruta));

  return p?.crear ?? false;

}

  puedeVer(ruta:string){

  if(this.esAdmin() || this.authService.getRol() === "SUPER"){
    return true;
  }

  const p=this.paginas.find(x=>ruta.startsWith(x.ruta));

  return p?.ver ?? false;

}

  puedeEditar(ruta:string){

  if(this.esAdmin() || this.authService.getRol() === "SUPER"){
    return true;
  }

  const p=this.paginas.find(x=>ruta.startsWith(x.ruta));

  return p?.editar ?? false;

}

  puedeEliminar(ruta:string){

  if(this.esAdmin() || this.authService.getRol() === "SUPER"){
    return true;
  }

  const p=this.paginas.find(x=>ruta.startsWith(x.ruta));

  return p?.eliminar ?? false;

}
}
