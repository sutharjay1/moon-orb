import { Landing } from "@/components/landing"
import { site } from "@/lib/site"

const about = {
  "@context": "https://schema.org",
  "@type": "SoftwareSourceCode",
  name: site.name,
  description: site.description,
  url: site.url,
  image: `${site.url}/og.jpg`,
  codeRepository: site.repo,
  programmingLanguage: ["TypeScript", "GLSL"],
  runtimePlatform: "Web browser",
  license: "https://opensource.org/license/mit",
  author: { "@type": "Person", ...site.author },
}

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(about) }}
      />
      <Landing />
    </>
  )
}
