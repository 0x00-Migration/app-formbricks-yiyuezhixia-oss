module.exports=[737695,a=>{"use strict";let b=(0,a.i(211857).registerClientReference)(function(){throw Error("Attempted to call WidgetStatusIndicator() from the server but WidgetStatusIndicator is on the client. It's not possible to invoke a client function from the server, it can only be rendered as a Component or passed to props of a Client Component.")},"[project]/apps/web/app/(app)/workspaces/[workspaceId]/components/WidgetStatusIndicator.tsx","WidgetStatusIndicator");a.s(["WidgetStatusIndicator",0,b])},688293,a=>{"use strict";var b=a.i(737695);a.n(b)},805003,a=>{"use strict";let b=(0,a.i(211857).registerClientReference)(function(){throw Error("Attempted to call CodeBlock() from the server but CodeBlock is on the client. It's not possible to invoke a client function from the server, it can only be rendered as a Component or passed to props of a Client Component.")},"[project]/apps/web/modules/ui/components/code-block/index.tsx","CodeBlock");a.s(["CodeBlock",0,b])},855041,a=>{"use strict";var b=a.i(805003);a.n(b)},958097,a=>{"use strict";let b=(0,a.i(211857).registerClientReference)(function(){throw Error("Attempted to call SetupInstructions() from the server but SetupInstructions is on the client. It's not possible to invoke a client function from the server, it can only be rendered as a Component or passed to props of a Client Component.")},"[project]/apps/web/modules/workspaces/settings/(setup)/app-connection/components/setup-instructions.tsx","SetupInstructions");a.s(["SetupInstructions",0,b])},96483,a=>{"use strict";var b=a.i(958097);a.n(b)},723180,a=>a.a(async(b,c)=>{try{var d=a.i(907997),e=a.i(137936),f=a.i(395936),g=a.i(688293),h=a.i(23418),i=a.i(190296),j=a.i(345200),k=a.i(893181),l=a.i(877644),m=a.i(855041),n=a.i(532569),o=a.i(323861),p=a.i(143386),q=a.i(382050),r=a.i(96483),s=a.i(713095),t=b([j,k,q]);[j,k,q]=t.then?(await t)():t;let u=async({params:a})=>{let b=await (0,k.f)(),{workspaceId:c}=await a,{workspace:e,session:s}=await (0,q.W)(c),t=!!s?.user.id&&await (0,j.f)(s.user.id,"a-b_app-connection_ai-prompt",{workspaceId:c})==="test",u=`Integrate Formbricks into my app. 
  
Detect my framework from the project files and follow the matching instructions below.

Workspace ID : ${e.id}
App URL      : ${i.Ae}

---

## HTML (no framework)
Paste this snippet into your <head> on every page:

  <!-- START Formbricks Surveys -->
  <script type="text/javascript">
  !function(){
      var appUrl = "${i.Ae}";
      var workspaceId = "${e.id}";
  var t=document.createElement("script");t.type="text/javascript",t.async=!0,t.src=appUrl+"/js/formbricks.umd.cjs";var e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(t,e),setTimeout(function(){window.formbricks.setup({workspaceId: workspaceId, appUrl: appUrl})},500)}();
  </script>
  <!-- END Formbricks Surveys -->

## React.js
1. Install: npm install @formbricks/js zod
2. In src/App.js (or App.tsx), add at the top level:

  import formbricks from "@formbricks/js";
  if (typeof window !== "undefined") {
    formbricks.setup({ workspaceId: "${e.id}", appUrl: "${i.Ae}" });
  }

## Next.js — App Router
1. Install: npm install @formbricks/js zod
2. Create app/formbricks.tsx:

  "use client";
  import { usePathname, useSearchParams } from "next/navigation";
  import { useEffect } from "react";
  import formbricks from "@formbricks/js";

  export default function FormbricksProvider() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    useEffect(() => {
      formbricks.setup({ workspaceId: "${e.id}", appUrl: "${i.Ae}" });
    }, []);
    useEffect(() => { formbricks?.registerRouteChange(); }, [pathname, searchParams]);
    return null;
  }

3. In app/layout.tsx, add inside <html>:

  import { Suspense } from "react";
  import FormbricksProvider from "./formbricks";
  // ...
  <Suspense><FormbricksProvider /></Suspense>

## Next.js — Pages Router
1. Install: npm install @formbricks/js zod
2. In src/pages/_app.tsx:

  import { useRouter } from "next/router";
  import { useEffect } from "react";
  import formbricks from "@formbricks/js";

  if (typeof window !== "undefined") {
    formbricks.setup({ workspaceId: "${e.id}", appUrl: "${i.Ae}" });
  }
  export default function App({ Component, pageProps }) {
    const router = useRouter();
    useEffect(() => {
      const handleRouteChange = formbricks?.registerRouteChange;
      router.events.on("routeChangeComplete", handleRouteChange);
      return () => router.events.off("routeChangeComplete", handleRouteChange);
    }, []);
    return <Component {...pageProps} />;
  }

## Vue.js
1. Install: npm install @formbricks/js
2. Create src/formbricks.js:

  import formbricks from "@formbricks/js";
  if (typeof window !== "undefined") {
    formbricks.setup({ workspaceId: "${e.id}", appUrl: "${i.Ae}" });
  }
  export default formbricks;

3. In src/main.js, import formbricks and add:

  router.afterEach(() => {
    if (typeof formbricks !== "undefined") formbricks.registerRouteChange();
  });

## React Native
1. Install: npm install @formbricks/react-native
2. In App.js/App.tsx:

  import Formbricks from "@formbricks/react-native";
  const config = { workspaceId: "${e.id}", appUrl: "${i.Ae}" };
  // Render <Formbricks initConfig={config} /> inside your root component.

## Flutter
1. Add to pubspec.yaml: formbricks (run flutter pub add formbricks)
2. Mount the widget high in your widget tree:

  Formbricks(appUrl: "${i.Ae}", workspaceId: "${e.id}")

3. Drive it via static API: await Formbricks.track("event"), Formbricks.setUserId("uid"), etc.

## iOS (Swift)
1. Add via Swift Package Manager: https://github.com/formbricks/ios.git
2. Initialize on app launch:

  import FormbricksSDK
  let config = FormbricksConfig.Builder(appUrl: "${i.Ae}", workspaceId: "${e.id}").build()
  Formbricks.setup(with: config)
  Formbricks.setUserId("your-user-id")

## Android (Kotlin)
1. Add to build.gradle.kts:
   implementation("com.formbricks:android:1.0.0")
   Also enable dataBinding = true under android.buildFeatures.
2. Initialize in your Activity:

  val config = FormbricksConfig.Builder("${i.Ae}", "${e.id}")
    .setFragmentManager(supportFragmentManager).build()
  Formbricks.setup(this, config)
  Formbricks.setUserId("your-user-id")

---

## After setup — identify users

Call setUserId with the authenticated user's ID. Call logout() on sign-out.

  // Web
  formbricks.setUserId("your-user-id");
  formbricks.logout();

## Validate

Go to Settings → Connect your App — the widget indicator should turn green.
To debug, add ?formbricksDebug=true to your app URL and check the browser console.`,v=`<!-- START Formbricks Surveys -->
<script type="text/javascript">
!function(){
    var appUrl = "${i.Ae}";
    var workspaceId = "${e.id}";
var t=document.createElement("script");t.type="text/javascript",t.async=!0,t.src=appUrl+"/js/formbricks.umd.cjs";var e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(t,e),setTimeout(function(){window.formbricks.setup({workspaceId: workspaceId, appUrl: appUrl})},500)}();
</script>
<!-- END Formbricks Surveys -->`;return(0,d.jsxs)(o.f,{children:[(0,d.jsx)(p.f,{pageTitle:b("common.connect_your_app")}),(0,d.jsxs)("div",{className:"space-y-4",children:[(0,d.jsx)(h.SettingsCard,{title:b("workspace.app-connection.sdk_connection_details"),description:b("workspace.app-connection.sdk_connection_details_description"),children:(0,d.jsxs)("div",{className:"space-y-3",children:[(0,d.jsx)(n.IdBadge,{id:e.id,label:b("workspace.app-connection.workspace_id")}),e.legacyEnvironmentId&&(0,d.jsx)(n.IdBadge,{id:e.legacyEnvironmentId,label:b("workspace.app-connection.environment_id_legacy")}),(0,d.jsx)(n.IdBadge,{id:i.Ae,label:b("workspace.app-connection.webapp_url")}),e.legacyEnvironmentId&&(0,d.jsx)(l.Alert,{variant:"info",size:"small",role:"status",children:(0,d.jsx)(l.AlertDescription,{children:(0,d.jsxs)("p",{children:[b("workspace.app-connection.environment_id_legacy_alert")," ",(0,d.jsx)(f.default,{href:"https://formbricks.com/docs/surveys/website-app-surveys/workspace-id-migration",target:"_blank",rel:"noopener noreferrer",children:b("workspace.app-connection.environment_id_legacy_alert_link")})]})})})]})}),(0,d.jsx)(h.SettingsCard,{title:b("workspace.app-connection.how_to_setup"),description:b("workspace.app-connection.how_to_setup_description"),children:t?(0,d.jsx)(r.SetupInstructions,{htmlSnippet:v,aiPrompt:u}):(0,d.jsx)(m.CodeBlock,{customEditorClass:"bg-white! border border-slate-200",language:"html",noMargin:!0,children:v})}),(0,d.jsx)(h.SettingsCard,{title:b("workspace.app-connection.app_connection"),description:b("workspace.app-connection.app_connection_description"),children:e&&(0,d.jsxs)("div",{className:"space-y-4",children:[(0,d.jsx)(g.WidgetStatusIndicator,{workspace:e}),e.appSetupCompleted?(0,d.jsxs)(l.Alert,{variant:"warning",role:"status",children:[(0,d.jsx)(l.AlertTitle,{children:b("workspace.app-connection.cache_update_delay_title")}),(0,d.jsx)(l.AlertDescription,{children:b("workspace.app-connection.cache_update_delay_description")})]}):(0,d.jsxs)(l.Alert,{variant:"info",role:"status",children:[(0,d.jsx)(l.AlertTitle,{children:b("workspace.app-connection.setup_alert_title")}),(0,d.jsx)(l.AlertDescription,{children:b("workspace.app-connection.setup_alert_description")}),(0,d.jsx)(l.AlertButton,{asChild:!0,children:(0,d.jsx)(f.default,{href:"https://formbricks.com/docs/surveys/website-app-surveys/framework-guides",target:"_blank",rel:"noopener noreferrer",children:b("common.learn_more")})})]})]})})]})]})};(0,s.ensureServerEntryExports)([u]),(0,e.registerServerReference)(u,"40fb1bea0daf48ccf211cf361e3893f555e5fa1faa",null),a.s(["f",0,u]),c()}catch(a){c(a)}},!1)];

//# sourceMappingURL=apps_web_0op401tztjtkw._.js.map