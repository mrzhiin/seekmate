import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
	type ConfigPlugin,
	withDangerousMod,
	withProjectBuildGradle,
} from "expo/config-plugins";

type AndroidBuildVersionsOptions = {
	gradleVersion: string;
	agpVersion: string;
};

const withAndroidBuildVersions: ConfigPlugin<AndroidBuildVersionsOptions> = (
	config,
	{ gradleVersion, agpVersion },
) => {
	for (const [name, version] of Object.entries({ gradleVersion, agpVersion })) {
		if (!/^\d+\.\d+(?:\.\d+)?$/.test(version)) {
			throw new Error(`withAndroidBuildVersions: invalid ${name}`);
		}
	}

	config = withProjectBuildGradle(config, (mod) => {
		const classpath =
			/^(\s*classpath\s*\(\s*['"]com\.android\.tools\.build:gradle)(?::[^'"\r\n]+)?(?=['"])/m;
		if (!classpath.test(mod.modResults.contents)) {
			throw new Error("AGP classpath not found in android/build.gradle");
		}
		mod.modResults.contents = mod.modResults.contents.replace(
			classpath,
			`$1:${agpVersion}`,
		);
		return mod;
	});

	return withDangerousMod(config, [
		"android",
		async (mod) => {
			const file = join(
				mod.modRequest.platformProjectRoot,
				"gradle/wrapper/gradle-wrapper.properties",
			);
			const contents = await readFile(file, "utf8");
			const distribution =
				/^(distributionUrl=.*\/gradle-)\d+(?:\.\d+)+-(bin|all)\.zip$/m;
			if (!distribution.test(contents)) {
				throw new Error(`Gradle distributionUrl not found in ${file}`);
			}
			const updated = contents.replace(
				distribution,
				`$1${gradleVersion}-$2.zip`,
			);
			if (updated !== contents) {
				await writeFile(file, updated);
			}
			return mod;
		},
	]);
};

export default withAndroidBuildVersions;
