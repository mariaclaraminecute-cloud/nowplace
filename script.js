const API="https://nowplace.onrender.com";

const homeScreen=document.getElementById("homeScreen");
const cameraScreen=document.getElementById("cameraScreen");
const previewScreen=document.getElementById("previewScreen");
const newNowBtn=document.getElementById("newNowBtn");
const captureBtn=document.getElementById("captureBtn");
const publishBtn=document.getElementById("publishBtn");
const cancelBtn=document.getElementById("cancelBtn");
const cameraTitle=document.getElementById("cameraTitle");
const camera=document.getElementById("camera");
const canvas=document.getElementById("canvas");
const environmentPreview=document.getElementById("environmentPreview");
const selfiePreview=document.getElementById("selfiePreview");
const locationText=document.getElementById("locationText");
const nearbySection=document.getElementById("nearbySection");
const blockedMessage=document.getElementById("blockedMessage");
const nowList=document.getElementById("nowList");

let stream=null;
let fotoAmbiente=null;
let fotoSelfie=null;
let latitude=null;
let longitude=null;
let etapaCamera="ambiente";

verificarAPI();

async function verificarAPI(){
    try{
        const resposta=await fetch(`${API}/`);
        const dados=await resposta.json();
        console.log(dados.mensagem);
    }catch(erro){
        console.error("Erro ao conectar com a API:",erro);
    }
}

newNowBtn.addEventListener("click",async()=>{
    etapaCamera="ambiente";
    cameraTitle.textContent="Tire uma foto do ambiente";
    homeScreen.classList.add("hidden");
    cameraScreen.classList.remove("hidden");
    await abrirCamera();
});

async function abrirCamera(){
    try{
        stream=await navigator.mediaDevices.getUserMedia({
            video:{facingMode:"environment"},
            audio:false
        });
        camera.srcObject=stream;
    }catch(erro){
        console.error(erro);
        alert("Não foi possível acessar a câmera.");
    }
}

captureBtn.addEventListener("click",()=>{
    const contexto=canvas.getContext("2d");

    canvas.width=camera.videoWidth;
    canvas.height=camera.videoHeight;

    contexto.drawImage(camera,0,0,canvas.width,canvas.height);

    const foto=canvas.toDataURL("image/jpeg");

    if(etapaCamera==="ambiente"){
        fotoAmbiente=foto;
        etapaCamera="selfie";
        cameraTitle.textContent="Agora tire uma selfie";
        trocarCamera();
    }else{
        fotoSelfie=foto;
        pararCamera();
        mostrarPreview();
    }
});

async function trocarCamera(){
    pararCamera();

    try{
        stream=await navigator.mediaDevices.getUserMedia({
            video:{facingMode:"user"},
            audio:false
        });
        camera.srcObject=stream;
    }catch(erro){
        console.error(erro);
        alert("Não foi possível abrir a câmera frontal.");
    }
}

function pararCamera(){
    if(stream){
        stream.getTracks().forEach(track=>track.stop());
        stream=null;
    }
}

function mostrarPreview(){
    cameraScreen.classList.add("hidden");
    previewScreen.classList.remove("hidden");

    environmentPreview.src=fotoAmbiente;
    selfiePreview.src=fotoSelfie;

    obterLocalizacao();
}

function obterLocalizacao(){
    locationText.textContent="Obtendo localização...";

    if(!navigator.geolocation){
        locationText.textContent="Seu navegador não suporta localização.";
        return;
    }

    navigator.geolocation.getCurrentPosition(
        posicao=>{
            latitude=posicao.coords.latitude;
            longitude=posicao.coords.longitude;

            locationText.textContent=
                `Localização encontrada: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        },
        erro=>{
            console.error(erro);
            locationText.textContent="Não foi possível obter sua localização.";
        }
    );
}

publishBtn.addEventListener("click",async()=>{
    if(!fotoAmbiente||!fotoSelfie){
        alert("Você precisa tirar as duas fotos.");
        return;
    }

    if(latitude===null||longitude===null){
        alert("Aguarde a localização ser encontrada.");
        return;
    }

    const usuario=prompt("Digite seu nome:");

    if(!usuario)return;

    const legenda=prompt("Digite uma legenda:")||"";

    publishBtn.disabled=true;
    publishBtn.textContent="Publicando...";

    try{
        const resposta=await fetch(`${API}/api/posts`,{
            method:"POST",
            headers:{
                "Content-Type":"application/json"
            },
            body:JSON.stringify({
                usuario:usuario,
                fotoAmbiente:fotoAmbiente,
                fotoSelfie:fotoSelfie,
                lat:latitude,
                lng:longitude,
                legenda:legenda
            })
        });

        const dados=await resposta.json();

        if(resposta.status===201){
            alert("Now publicado com sucesso! 🎉");

            previewScreen.classList.add("hidden");
            homeScreen.classList.remove("hidden");

            await buscarPosts(usuario);
        }else{
            alert(dados.erro||"Erro ao publicar o Now.");
        }
    }catch(erro){
        console.error(erro);
        alert("Erro ao conectar com a API.");
    }

    publishBtn.disabled=false;
    publishBtn.textContent="Publicar Now";
});

async function buscarPosts(usuario){
    if(latitude===null||longitude===null)return;

    try{
        const parametros=new URLSearchParams({
            usuario:usuario,
            lat:latitude,
            lng:longitude,
            raioKm:5
        });

        const resposta=await fetch(
            `${API}/api/posts?${parametros.toString()}`
        );

        const dados=await resposta.json();

        if(resposta.status===403){
            nearbySection.classList.add("hidden");
            blockedMessage.classList.remove("hidden");
            return;
        }

        if(!resposta.ok){
            console.error(dados);
            return;
        }

        blockedMessage.classList.add("hidden");
        nearbySection.classList.remove("hidden");

        mostrarPosts(dados);
    }catch(erro){
        console.error("Erro ao buscar posts:",erro);
    }
}

function mostrarPosts(posts){
    nowList.innerHTML="";

    if(posts.length===0){
        nowList.innerHTML="<p>Nenhum Now próximo encontrado.</p>";
        return;
    }

    posts.forEach(post=>{
        const card=document.createElement("div");
        card.className="now-card";

        card.innerHTML=`
            <div class="now-header">
                <span class="now-user">@${post.usuario}</span>
                <span class="now-location">📍 ${post.endereco||"Localização desconhecida"}</span>
            </div>

            <div class="photo-stack">
                <img class="photo main" src="${post.fotoAmbiente}" alt="Ambiente">
                <img class="photo secondary" src="${post.fotoSelfie}" alt="Selfie">
            </div>

            <p>${post.legenda||""}</p>
        `;

        nowList.appendChild(card);
    });
}

cancelBtn.addEventListener("click",()=>{
    pararCamera();
    voltarInicio();
});

function voltarInicio(){
    pararCamera();
    cameraScreen.classList.add("hidden");
    previewScreen.classList.add("hidden");
    homeScreen.classList.remove("hidden");
}