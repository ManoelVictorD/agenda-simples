/* Frame-buster: o GitHub Pages não permite header de segurança, então a
   proteção contra framing é feita aqui (baseline A7/A39). Sem esta
   proteção, o site poderia ser embutido num iframe por terceiros. */
if (window.top !== window.self) {
  window.top.location = window.self.location;
}
