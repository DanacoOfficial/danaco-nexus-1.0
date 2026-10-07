package pl.danaco.nexus.config

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class NexusConfigTest {
    @Test
    fun `aplikacja pod app i witryna pod domena glowna`() {
        assertEquals("https://app.danaco-nexus.pl", NexusConfig.BASE_URL)
        assertEquals("app.danaco-nexus.pl", NexusConfig.HOST)
        assertEquals("danaco-nexus.pl", NexusConfig.SITE)
    }

    @Test
    fun `logowanie w Nexus Home i chmura zostaja w aplikacji`() {
        assertTrue(NexusConfig.isNexusHost("app.danaco-nexus.pl"))
        assertTrue(NexusConfig.isNexusHost("danaco-nexus.pl"))
        assertTrue(NexusConfig.isNexusHost("Cloud.Danaco-Nexus.pl"))
        assertFalse(NexusConfig.isNexusHost("danaco-nexus.pl.example.com"))
        assertFalse(NexusConfig.isNexusHost("zlydanaco-nexus.pl"))
        assertFalse(NexusConfig.isNexusHost(null))
    }

    @Test
    fun `domena witryny dla innych adresow serwera`() {
        assertEquals("danaco-nexus.pl", NexusConfig.siteOf("test-app.danaco-nexus.pl"))
        assertEquals("danaco-nexus.pl", NexusConfig.siteOf("danaco-nexus.pl"))
        assertEquals("localhost", NexusConfig.siteOf("localhost"))
        assertEquals("10.0.2.2", NexusConfig.siteOf("10.0.2.2"))
    }
}
