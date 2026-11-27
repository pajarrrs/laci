package com.laci.kdf

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.NoSuchAlgorithmException
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

class LaciKdfModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LaciKdf")

    AsyncFunction("pbkdf2Sha256") { password: String, saltHex: String, iterations: Int, dkLen: Int ->
      if (iterations < 1 || dkLen < 1) {
        throw IllegalArgumentException("Invalid PBKDF2 parameters")
      }
      val saltBytes = hexToBytes(saltHex)
      val chars = password.toCharArray()
      val spec = PBEKeySpec(chars, saltBytes, iterations, dkLen * 8)
      try {
        val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        val derived = factory.generateSecret(spec).encoded
        bytesToHex(derived)
      } catch (_: NoSuchAlgorithmException) {
        null
      } finally {
        spec.clearPassword()
        chars.fill('\u0000')
      }
    }
  }

  private fun hexToBytes(hex: String): ByteArray {
    if (hex.length % 2 != 0) {
      throw IllegalArgumentException("Invalid salt hex length")
    }
    val out = ByteArray(hex.length / 2)
    var i = 0
    while (i < hex.length) {
      val hi = Character.digit(hex[i], 16)
      val lo = Character.digit(hex[i + 1], 16)
      if (hi < 0 || lo < 0) {
        throw IllegalArgumentException("Invalid salt hex character")
      }
      out[i / 2] = ((hi shl 4) or lo).toByte()
      i += 2
    }
    return out
  }

  private fun bytesToHex(bytes: ByteArray): String {
    val hexChars = "0123456789abcdef"
    val out = CharArray(bytes.size * 2)
    for (i in bytes.indices) {
      val v = bytes[i].toInt() and 0xFF
      out[i * 2] = hexChars[v ushr 4]
      out[i * 2 + 1] = hexChars[v and 0x0F]
    }
    return String(out)
  }
}
