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

tienePermiso(ruta:string){

  const rol = this.authService.getRol();

  if(rol === "SUPER"){
    return true;
  }

  const p=this.paginas.find(x=>ruta.startsWith(x.ruta));
  return p?.tiene_permiso ?? p?.permiso ?? p?.ver ?? false;

}
puedeCrear(ruta:string){

  const rol = this.authService.getRol();

  if(rol === "SUPER"){
    return true;
  }

  const p=this.paginas.find(x=>ruta.startsWith(x.ruta));

  return p?.crear ?? false;

}

puedeVer(ruta:string){

  const rol = this.authService.getRol();

  if(rol === "SUPER"){
    return true;
  }

  const p=this.paginas.find(x=>ruta.startsWith(x.ruta));

  return p?.ver ?? false;

}

puedeEditar(ruta:string){

  const rol = this.authService.getRol();

  if(rol === "SUPER"){
    return true;
  }

  const p=this.paginas.find(x=>ruta.startsWith(x.ruta));

  return p?.editar ?? false;

}

puedeEliminar(ruta:string){

  const rol = this.authService.getRol();

  if(rol === "SUPER"){
    return true;
  }

  const p=this.paginas.find(x=>ruta.startsWith(x.ruta));

  return p?.eliminar ?? false;

}
}
