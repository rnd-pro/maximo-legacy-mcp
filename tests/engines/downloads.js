const MAVEN = 'https://repo1.maven.org/maven2';
const TEMURIN = 'https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1%2B2';

export const LIBRARIES = [
  {
    file: 'rhino-1.7R3.jar',
    url: `${MAVEN}/org/mozilla/rhino/1.7R3/rhino-1.7R3.jar`,
    sha256: '54f044b054726042ba39e1116d0a9a93dcc3b3f390a79986a6251d8bb2167e6d',
  },
  {
    file: 'nashorn-core-15.6.jar',
    url: `${MAVEN}/org/openjdk/nashorn/nashorn-core/15.6/nashorn-core-15.6.jar`,
    sha256: 'c7fc8ee4a5ac3a2d8ed9c0369439e457c675631307055704fcb8406bb1bf677b',
  },
  {
    file: 'asm-9.7.1.jar',
    url: `${MAVEN}/org/ow2/asm/asm/9.7.1/asm-9.7.1.jar`,
    sha256: '8cadd43ac5eb6d09de05faecca38b917a040bb9139c7edeb4cc81c740b713281',
  },
  {
    file: 'asm-analysis-9.7.1.jar',
    url: `${MAVEN}/org/ow2/asm/asm-analysis/9.7.1/asm-analysis-9.7.1.jar`,
    sha256: '85b29371884ba31bb76edf22323c2c24e172c3267a67152eba3d1ccc2e041ef2',
  },
  {
    file: 'asm-commons-9.7.1.jar',
    url: `${MAVEN}/org/ow2/asm/asm-commons/9.7.1/asm-commons-9.7.1.jar`,
    sha256: '9a579b54d292ad9be171d4313fd4739c635592c2b5ac3a459bbd1049cddec6a0',
  },
  {
    file: 'asm-tree-9.7.1.jar',
    url: `${MAVEN}/org/ow2/asm/asm-tree/9.7.1/asm-tree-9.7.1.jar`,
    sha256: '9929881f59eb6b840e86d54570c77b59ce721d104e6dfd7a40978991c2d3b41f',
  },
  {
    file: 'asm-util-9.7.1.jar',
    url: `${MAVEN}/org/ow2/asm/asm-util/9.7.1/asm-util-9.7.1.jar`,
    sha256: 'f885be71b5c90556f5f1ad1c4f9276b29b96057c497d46666fe4ddbec3cb43c6',
  },
];

/** @type {Record<string, { url: string, sha256: string }>} */
export const JAVA_ARCHIVES = {
  'darwin-arm64': {
    url: `${TEMURIN}/OpenJDK17U-jdk_aarch64_mac_hotspot_17.0.21.1_2.tar.gz`,
    sha256: '2a88ccb044a8fb00957be93245da6357c11b55717511509d147cbcc5d93b2109',
  },
  'darwin-x64': {
    url: `${TEMURIN}/OpenJDK17U-jdk_x64_mac_hotspot_17.0.21.1_2.tar.gz`,
    sha256: '63a1469b52a8063a9f70e539f815093f3a33ef71e6f901b5f43545dbe4e72858',
  },
  'linux-arm64': {
    url: `${TEMURIN}/OpenJDK17U-jdk_aarch64_linux_hotspot_17.0.21.1_2.tar.gz`,
    sha256: '1d808f4b558e9de63d8ba3ead21ffc8b9de204894eff3c19d52c1480aa17cc58',
  },
  'linux-x64': {
    url: `${TEMURIN}/OpenJDK17U-jdk_x64_linux_hotspot_17.0.21.1_2.tar.gz`,
    sha256: '0b0ac5eab6db6abaec68c9913bcddb31321e5da411c45073d520d9c125e6f7b4',
  },
};
