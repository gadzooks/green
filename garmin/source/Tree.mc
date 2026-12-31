import Toybox.Lang;

const STALE_SECONDS = 6 * 60 * 60;

// Which bundled picture shows this state, or null if the server sent something unknown.
function treePicture(tree as Object?, stage as Object?, cond as Object?) as ResourceId? {
    var conditions = ["flourishing", "thriving", "thirsty", "wilting"] as Array<Object?>;
    var pictures = {
        "sequoia" => [
            [Rez.Drawables.sequoia_0_flourishing, Rez.Drawables.sequoia_0_thriving, Rez.Drawables.sequoia_0_thirsty, Rez.Drawables.sequoia_0_wilting],
            [Rez.Drawables.sequoia_1_flourishing, Rez.Drawables.sequoia_1_thriving, Rez.Drawables.sequoia_1_thirsty, Rez.Drawables.sequoia_1_wilting],
            [Rez.Drawables.sequoia_2_flourishing, Rez.Drawables.sequoia_2_thriving, Rez.Drawables.sequoia_2_thirsty, Rez.Drawables.sequoia_2_wilting],
            [Rez.Drawables.sequoia_3_flourishing, Rez.Drawables.sequoia_3_thriving, Rez.Drawables.sequoia_3_thirsty, Rez.Drawables.sequoia_3_wilting],
            [Rez.Drawables.sequoia_4_flourishing, Rez.Drawables.sequoia_4_thriving, Rez.Drawables.sequoia_4_thirsty, Rez.Drawables.sequoia_4_wilting],
            [Rez.Drawables.sequoia_5_flourishing, Rez.Drawables.sequoia_5_thriving, Rez.Drawables.sequoia_5_thirsty, Rez.Drawables.sequoia_5_wilting],
            [Rez.Drawables.sequoia_6_flourishing, Rez.Drawables.sequoia_6_thriving, Rez.Drawables.sequoia_6_thirsty, Rez.Drawables.sequoia_6_wilting]
        ],
        "rainforest" => [
            [Rez.Drawables.rainforest_0_flourishing, Rez.Drawables.rainforest_0_thriving, Rez.Drawables.rainforest_0_thirsty, Rez.Drawables.rainforest_0_wilting],
            [Rez.Drawables.rainforest_1_flourishing, Rez.Drawables.rainforest_1_thriving, Rez.Drawables.rainforest_1_thirsty, Rez.Drawables.rainforest_1_wilting],
            [Rez.Drawables.rainforest_2_flourishing, Rez.Drawables.rainforest_2_thriving, Rez.Drawables.rainforest_2_thirsty, Rez.Drawables.rainforest_2_wilting],
            [Rez.Drawables.rainforest_3_flourishing, Rez.Drawables.rainforest_3_thriving, Rez.Drawables.rainforest_3_thirsty, Rez.Drawables.rainforest_3_wilting],
            [Rez.Drawables.rainforest_4_flourishing, Rez.Drawables.rainforest_4_thriving, Rez.Drawables.rainforest_4_thirsty, Rez.Drawables.rainforest_4_wilting],
            [Rez.Drawables.rainforest_5_flourishing, Rez.Drawables.rainforest_5_thriving, Rez.Drawables.rainforest_5_thirsty, Rez.Drawables.rainforest_5_wilting],
            [Rez.Drawables.rainforest_6_flourishing, Rez.Drawables.rainforest_6_thriving, Rez.Drawables.rainforest_6_thirsty, Rez.Drawables.rainforest_6_wilting]
        ],
        "oak" => [
            [Rez.Drawables.oak_0_flourishing, Rez.Drawables.oak_0_thriving, Rez.Drawables.oak_0_thirsty, Rez.Drawables.oak_0_wilting],
            [Rez.Drawables.oak_1_flourishing, Rez.Drawables.oak_1_thriving, Rez.Drawables.oak_1_thirsty, Rez.Drawables.oak_1_wilting],
            [Rez.Drawables.oak_2_flourishing, Rez.Drawables.oak_2_thriving, Rez.Drawables.oak_2_thirsty, Rez.Drawables.oak_2_wilting],
            [Rez.Drawables.oak_3_flourishing, Rez.Drawables.oak_3_thriving, Rez.Drawables.oak_3_thirsty, Rez.Drawables.oak_3_wilting],
            [Rez.Drawables.oak_4_flourishing, Rez.Drawables.oak_4_thriving, Rez.Drawables.oak_4_thirsty, Rez.Drawables.oak_4_wilting],
            [Rez.Drawables.oak_5_flourishing, Rez.Drawables.oak_5_thriving, Rez.Drawables.oak_5_thirsty, Rez.Drawables.oak_5_wilting],
            [Rez.Drawables.oak_6_flourishing, Rez.Drawables.oak_6_thriving, Rez.Drawables.oak_6_thirsty, Rez.Drawables.oak_6_wilting]
        ],
        "cypress" => [
            [Rez.Drawables.cypress_0_flourishing, Rez.Drawables.cypress_0_thriving, Rez.Drawables.cypress_0_thirsty, Rez.Drawables.cypress_0_wilting],
            [Rez.Drawables.cypress_1_flourishing, Rez.Drawables.cypress_1_thriving, Rez.Drawables.cypress_1_thirsty, Rez.Drawables.cypress_1_wilting],
            [Rez.Drawables.cypress_2_flourishing, Rez.Drawables.cypress_2_thriving, Rez.Drawables.cypress_2_thirsty, Rez.Drawables.cypress_2_wilting],
            [Rez.Drawables.cypress_3_flourishing, Rez.Drawables.cypress_3_thriving, Rez.Drawables.cypress_3_thirsty, Rez.Drawables.cypress_3_wilting],
            [Rez.Drawables.cypress_4_flourishing, Rez.Drawables.cypress_4_thriving, Rez.Drawables.cypress_4_thirsty, Rez.Drawables.cypress_4_wilting],
            [Rez.Drawables.cypress_5_flourishing, Rez.Drawables.cypress_5_thriving, Rez.Drawables.cypress_5_thirsty, Rez.Drawables.cypress_5_wilting],
            [Rez.Drawables.cypress_6_flourishing, Rez.Drawables.cypress_6_thriving, Rez.Drawables.cypress_6_thirsty, Rez.Drawables.cypress_6_wilting]
        ],
        "banyan" => [
            [Rez.Drawables.banyan_0_flourishing, Rez.Drawables.banyan_0_thriving, Rez.Drawables.banyan_0_thirsty, Rez.Drawables.banyan_0_wilting],
            [Rez.Drawables.banyan_1_flourishing, Rez.Drawables.banyan_1_thriving, Rez.Drawables.banyan_1_thirsty, Rez.Drawables.banyan_1_wilting],
            [Rez.Drawables.banyan_2_flourishing, Rez.Drawables.banyan_2_thriving, Rez.Drawables.banyan_2_thirsty, Rez.Drawables.banyan_2_wilting],
            [Rez.Drawables.banyan_3_flourishing, Rez.Drawables.banyan_3_thriving, Rez.Drawables.banyan_3_thirsty, Rez.Drawables.banyan_3_wilting],
            [Rez.Drawables.banyan_4_flourishing, Rez.Drawables.banyan_4_thriving, Rez.Drawables.banyan_4_thirsty, Rez.Drawables.banyan_4_wilting],
            [Rez.Drawables.banyan_5_flourishing, Rez.Drawables.banyan_5_thriving, Rez.Drawables.banyan_5_thirsty, Rez.Drawables.banyan_5_wilting],
            [Rez.Drawables.banyan_6_flourishing, Rez.Drawables.banyan_6_thriving, Rez.Drawables.banyan_6_thirsty, Rez.Drawables.banyan_6_wilting]
        ]
    } as Dictionary<Object, Array<Array<ResourceId>>>;
    if (tree == null || !(stage instanceof Number)) {
        return null;
    }
    var stages = pictures[tree];
    var condition = conditions.indexOf(cond);
    if (stages == null || condition < 0 || stage < 0 || stage >= stages.size()) {
        return null;
    }
    return stages[stage][condition];
}

// Null while the data is fresh, otherwise its age as short text.
function staleText(fetchedAt as Number, now as Number) as String? {
    var age = now - fetchedAt;
    if (age < STALE_SECONDS) {
        return null;
    }
    var hours = age / 3600;
    return hours < 48 ? hours + "h old" : (hours / 24) + "d old";
}

function timeText(hour as Number, minute as Number, is24Hour as Boolean) as String {
    if (!is24Hour) {
        hour = hour % 12 == 0 ? 12 : hour % 12;
    }
    return hour + ":" + minute.format("%02d");
}
