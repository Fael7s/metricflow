
      const REPORT_SURVEY_ID = "019a46ef-f7dd-0000-58be-14fbb8b91d15";
      const MESSAGE_ID = "019dbccc-42b4-7fd5-9284-e026533d27b5";
      const EVALUATION_SESSION_ID = "019dbccb-966a-77f2-ac3c-a1fbbd8d2024";
      const getStorageKey = (prefix) => `${prefix}_${MESSAGE_ID}`;
      const hasStorageKey = (prefix) => !!localStorage.getItem(getStorageKey(prefix));

      // snippet below comes from posthog's documentation for running in html pages
      // prettier-ignore
      !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.async=!0,p.src=s.api_host+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="capture identify alias people.set people.set_once set_config register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled onFeatureFlags getFeatureFlag getFeatureFlagPayload reloadFeatureFlags group updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures getActiveMatchingSurveys getSurveys onSessionId".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);

      const POSTHOG_API_KEY = "phc_LG7IJbVJqBsk584rbcKca0D5lV2vHguiijDrVji7yDM";
      if (POSTHOG_API_KEY) {
        posthog.init(POSTHOG_API_KEY, {
          api_host: "/ph",
          ui_host: "https://us.posthog.com",
          person_profiles: "identified_only",
          autocapture: false,
          disable_session_recording: true,
          before_send: (event) => {
            if (event.event === "survey sent") {
              // On the first survey answer sent, also send the report event
              if (!hasStorageKey("code_reported")) {
                localStorage.setItem(getStorageKey("code_reported"), "true");
                posthog.capture?.("code_preview_banner_report");
              }
              // When the survey is completed, hide the report button
              if (event.properties?.$survey_completed === true) {
                localStorage.setItem(getStorageKey("survey_completed"), "true");
                document.querySelector(".report-content-btn").style.display = "none";
              }
            }
            return event;
          },
        });
        posthog.register({ message_id: MESSAGE_ID, evaluation_session_id: EVALUATION_SESSION_ID });
      }
    
      const iframe = document.getElementById("preview-iframe");
      iframe.addEventListener("load", () => iframe.focus());

      document.addEventListener("DOMContentLoaded", () => {
        if (!hasStorageKey("code_reported") || !hasStorageKey("survey_completed")) {
          document.querySelector(".report-content-btn").style.display = "block";
        }
      });

      function onCodePreviewBannerCTAClicked(event) {
        posthog?.capture?.("code_preview_banner_cta_clicked");
      }

      function reportContent(event) {
        event.preventDefault();
        event.stopPropagation();
        if (!posthog || !posthog.capture || !posthog.setPersonProperties || !posthog.displaySurvey) return;

        if (!hasStorageKey("survey_completed")) {
          posthog.setPersonProperties?.({
            last_reported_message_id: MESSAGE_ID,
            last_report_timestamp: Date.now(),
          });
          posthog.displaySurvey?.(REPORT_SURVEY_ID, {
            ignoreConditions: true,
            ignoreDelay: true,
          });
        }
      }

      function dismissBanner(event) {
        event.preventDefault();
        event.stopPropagation();
        posthog?.capture?.("code_preview_banner_dismiss");

        const banner = document.getElementById("floating-banner");
        banner.classList.add("dismissed");
        setTimeout(() => banner.remove(), 300);
      }
    