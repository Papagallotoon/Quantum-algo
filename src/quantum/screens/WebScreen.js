import React, { useRef, useEffect, useState } from "react";
import { View, Text, ActivityIndicator, Pressable } from "react-native";
import { WebView } from "react-native-webview";
import { C, T } from "../theme";

// Pages du site (Aujourd'hui, ETF, PGM...) affichees dans l'appli : toujours a jour, sans republier l'appli.
export var SITE_URL = "https://papagallotoon.github.io/Quantum-algo/";

// le site a son propre menu : on le cache, l'appli a deja sa barre d'onglets
var CSS = "#nav,.navnl{display:none!important}header .bar{padding-top:6px!important}main.wrap{padding-bottom:30px!important}";
var INJECT = "(function(){var s=document.createElement('style');s.innerHTML=" + JSON.stringify(CSS) + ";(document.head||document.documentElement).appendChild(s);})();true;";

export default function WebScreen(props) {
  var ref = useRef(null);
  var [loading, setLoading] = useState(true);
  var [error, setError] = useState(false);
  var route = props.route || "";
  var first = useRef(route);

  useEffect(function () {
    if (ref.current && route !== first.current) {
      ref.current.injectJavaScript("location.hash='#/" + route + "';window.scrollTo(0,0);true;");
    }
    first.current = null;
  }, [route, props.nonce]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {error ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
          <Text style={[T.sans(15, "600"), { color: C.text, textAlign: "center", marginBottom: 14 }]}>Impossible de charger les données. Vérifie ta connexion internet.</Text>
          <Pressable onPress={function () { setError(false); setLoading(true); ref.current && ref.current.reload(); }} style={{ backgroundColor: C.brand, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 }}>
            <Text style={[T.sans(14, "700"), { color: "#0B0E1A" }]}>Réessayer</Text>
          </Pressable>
        </View>
      ) : null}
      <WebView
        ref={ref}
        source={{ uri: SITE_URL + "#/" + (first.current || route) }}
        style={{ flex: 1, backgroundColor: C.bg, display: error ? "none" : "flex" }}
        injectedJavaScriptBeforeContentLoaded={INJECT}
        injectedJavaScript={INJECT}
        domStorageEnabled
        javaScriptEnabled
        pullToRefreshEnabled
        setSupportMultipleWindows={false}
        onLoadEnd={function () { setLoading(false); }}
        onError={function () { setError(true); setLoading(false); }}
      />
      {loading && !error ? (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: C.bg }}>
          <ActivityIndicator color={C.brand} />
          <Text style={[T.sans(12, "500"), { color: C.dim, marginTop: 10 }]}>Chargement…</Text>
        </View>
      ) : null}
    </View>
  );
}
