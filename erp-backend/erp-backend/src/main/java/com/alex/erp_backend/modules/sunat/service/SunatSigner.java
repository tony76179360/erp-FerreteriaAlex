package com.alex.erp_backend.modules.sunat.service;

import org.springframework.stereotype.Service;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

import javax.xml.crypto.dsig.*;
import javax.xml.crypto.dsig.dom.DOMSignContext;
import javax.xml.crypto.dsig.keyinfo.KeyInfo;
import javax.xml.crypto.dsig.keyinfo.KeyInfoFactory;
import javax.xml.crypto.dsig.keyinfo.X509Data;
import javax.xml.crypto.dsig.spec.C14NMethodParameterSpec;
import javax.xml.crypto.dsig.spec.TransformParameterSpec;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.transform.Transformer;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Service
public class SunatSigner {

    public static class SignResult {
        public byte[] signedXml;
        public String hashCpe;
    }

    public SignResult firmarXML(byte[] xmlBytes, String p12Path, String p12Password) throws Exception {
        // Localizar archivo del certificado con resolución inteligente y fallbacks
        java.io.File certFile = null;
        if (p12Path != null && !p12Path.trim().isEmpty()) {
            java.io.File directFile = new java.io.File(p12Path);
            if (directFile.exists() && directFile.isFile()) {
                certFile = directFile;
            }
        }

        if (certFile == null) {
            String fileName = (p12Path != null && !p12Path.trim().isEmpty()) ? new java.io.File(p12Path).getName() : "certificado.p12";
            java.io.File[] candidateLocations = new java.io.File[] {
                new java.io.File("sunat_files/certs/" + fileName),
                new java.io.File("sunat_files/certs/certificado.p12"),
                new java.io.File("../sunat_files/certs/" + fileName)
            };
            for (java.io.File candidate : candidateLocations) {
                if (candidate.exists() && candidate.isFile()) {
                    certFile = candidate;
                    break;
                }
            }
        }

        if (certFile == null) {
            throw new java.io.FileNotFoundException("No se encontró el certificado digital en: " + p12Path + 
                ". Verifique que el archivo exista en sunat_files/certs/certificado.p12 o cárguelo desde Configuración SUNAT.");
        }

        // Load KeyStore
        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (FileInputStream fis = new FileInputStream(certFile)) {
            ks.load(fis, p12Password.toCharArray());
        }

        String alias = ks.aliases().nextElement();
        PrivateKey privateKey = (PrivateKey) ks.getKey(alias, p12Password.toCharArray());
        X509Certificate cert = (X509Certificate) ks.getCertificate(alias);

        // Parse Document
        DocumentBuilderFactory dbf = DocumentBuilderFactory.newInstance();
        dbf.setNamespaceAware(true);
        Document doc = dbf.newDocumentBuilder().parse(new ByteArrayInputStream(xmlBytes));

        // Find ExtensionContent node
        NodeList extensionContentList = doc.getElementsByTagName("ext:ExtensionContent");
        if (extensionContentList.getLength() == 0) {
            throw new Exception("Node ext:ExtensionContent not found in XML");
        }
        Element extContent = (Element) extensionContentList.item(0);

        // Prepare Signature Factory
        XMLSignatureFactory fac = XMLSignatureFactory.getInstance("DOM");
        
        Reference ref = fac.newReference("", fac.newDigestMethod(DigestMethod.SHA1, null),
                Collections.singletonList(fac.newTransform(Transform.ENVELOPED, (TransformParameterSpec) null)), null, null);

        SignedInfo si = fac.newSignedInfo(
                fac.newCanonicalizationMethod(CanonicalizationMethod.INCLUSIVE, (C14NMethodParameterSpec) null),
                fac.newSignatureMethod(SignatureMethod.RSA_SHA1, null), Collections.singletonList(ref));

        KeyInfoFactory kif = fac.getKeyInfoFactory();
        List<Object> x509Content = new ArrayList<>();
        x509Content.add(cert);
        X509Data xd = kif.newX509Data(x509Content);
        KeyInfo ki = kif.newKeyInfo(Collections.singletonList(xd));

        // Sign
        DOMSignContext dsc = new DOMSignContext(privateKey, extContent);
        XMLSignature signature = fac.newXMLSignature(si, ki);
        signature.sign(dsc);

        // The hashCpe is the DigestValue of the reference
        byte[] digestValue = ref.getDigestValue();
        String hashCpe = java.util.Base64.getEncoder().encodeToString(digestValue);

        // Convert to byte array
        TransformerFactory tf = TransformerFactory.newInstance();
        Transformer trans = tf.newTransformer();
        trans.setOutputProperty(javax.xml.transform.OutputKeys.ENCODING, "ISO-8859-1");
        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        trans.transform(new DOMSource(doc), new StreamResult(outputStream));

        SignResult result = new SignResult();
        result.signedXml = outputStream.toByteArray();
        result.hashCpe = hashCpe;

        return result;
    }
}
