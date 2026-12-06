import {Component,type ReactNode} from 'react';
export default class SceneBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<p className="note">No se pudo iniciar la escena 3D. Utiliza la lista de agentes.</p>:this.props.children;}
}
